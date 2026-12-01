package httpapi

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/services/notification-service/internal/application"
	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/services/notification-service/internal/infrastructure/jwks"
)

const (
	streamPath  = "/api/v1/notifications/stream"
	validToken  = "token-valido"
	frontOrigin = "http://localhost:5173"
)

var streamNow = time.Date(2026, 12, 1, 12, 0, 0, 0, time.UTC)

type fakeSessionValidator struct {
	expiresAt time.Time
	err       error
	received  string
}

func (f *fakeSessionValidator) ValidateSession(_ context.Context, token string) (string, time.Time, error) {
	f.received = token
	if f.err != nil {
		return "", time.Time{}, f.err
	}
	if token != validToken {
		return "", time.Time{}, jwks.ErrInvalidToken
	}
	return userID, f.expiresAt, nil
}

type streamAPI struct {
	server    *httptest.Server
	feed      *recordingFeed
	validator *fakeSessionValidator
}

func newStreamAPI(t *testing.T, validator *fakeSessionValidator) *streamAPI {
	t.Helper()
	if validator.expiresAt.IsZero() {
		validator.expiresAt = streamNow.Add(15 * time.Minute)
	}
	feed := &recordingFeed{Feed: application.NewFeed(), subscribed: make(chan struct{}, 10), unsubscribed: make(chan struct{}, 10)}
	handler := NewRouter(Dependencies{
		Logger: slog.New(slog.DiscardHandler), Ready: alwaysReady,
		Validator: fakeValidator{}, List: &fakeList{}, MarkRead: &fakeMarkRead{}, Delete: &fakeDelete{},
		Stream: StreamDependencies{
			Validator: validator, Feed: feed, AllowedOrigins: []string{"localhost:5173"},
			Now: func() time.Time { return streamNow },
		},
	})
	server := httptest.NewServer(handler)
	t.Cleanup(server.Close)
	return &streamAPI{server: server, feed: feed, validator: validator}
}

func (a *streamAPI) url() string {
	return "ws" + strings.TrimPrefix(a.server.URL, "http") + streamPath
}

func (a *streamAPI) dial(t *testing.T, protocols []string, headers http.Header) (*websocket.Conn, *http.Response, error) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if headers == nil {
		headers = http.Header{}
	}
	if headers.Get("Origin") == "" {
		headers.Set("Origin", frontOrigin)
	}
	conn, resp, err := websocket.Dial(ctx, a.url(), &websocket.DialOptions{Subprotocols: protocols, HTTPHeader: headers})
	if conn != nil {
		t.Cleanup(func() { _ = conn.CloseNow() })
	}
	return conn, resp, err
}

// recordingFeed avisa cuándo el handler registra y suelta su conexión: el Dial vuelve apenas termina el
// handshake, un instante antes de Subscribe.
type recordingFeed struct {
	*application.Feed
	subscribed   chan struct{}
	unsubscribed chan struct{}
}

func (f *recordingFeed) Subscribe(userID string) (*application.Subscription, func(), error) {
	sub, cancel, err := f.Feed.Subscribe(userID)
	if err != nil {
		return nil, nil, err
	}
	f.subscribed <- struct{}{}
	return sub, func() {
		cancel()
		f.unsubscribed <- struct{}{}
	}, nil
}

func waitFor(t *testing.T, signal <-chan struct{}, what string) {
	t.Helper()
	select {
	case <-signal:
	case <-time.After(2 * time.Second):
		t.Fatalf("no pasó a tiempo: %s", what)
	}
}

func protocolsWith(token string) []string {
	return []string{StreamSubprotocol, BearerSubprotocolPrefix + token}
}

func TestStreamSendsTheUsersNewNotifications(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{})
	conn, resp, err := a.dial(t, protocolsWith(validToken), nil)
	if err != nil {
		t.Fatalf("Dial() error = %v", err)
	}
	if got := resp.Header.Get("Sec-WebSocket-Protocol"); got != StreamSubprotocol {
		t.Fatalf("subprotocolo elegido = %q: nunca debe devolver el token", got)
	}
	waitFor(t, a.feed.subscribed, "registrar la conexión")

	a.feed.Publish("otro-usuario", application.NotificationView{ID: "ajeno"})
	a.feed.Publish(userID, application.NotificationView{
		ID: notificationID, Type: "VISIT_REQUESTED", Message: "Recibiste una nueva solicitud de visita.",
		PropertyID: "3c9d2e1f-4a5b-4c6d-8e7f-9a0b1c2d3e4f", CreatedAt: streamNow,
	})

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	var message map[string]any
	if err := wsjson.Read(ctx, conn, &message); err != nil {
		t.Fatalf("Read() error = %v", err)
	}
	if message["type"] != "notification.created" {
		t.Errorf("type = %v", message["type"])
	}
	notification, _ := message["notification"].(map[string]any)
	if notification["id"] != notificationID || notification["type"] != "VISIT_REQUESTED" {
		t.Errorf("notification = %v", notification)
	}
	if notification["visitId"] != nil || notification["readAt"] != nil {
		t.Errorf("visitId y readAt deberían ser null: %v", notification)
	}
	if notification["createdAt"] != "2026-12-01T12:00:00Z" {
		t.Errorf("createdAt = %v", notification["createdAt"])
	}
	if a.validator.received != validToken {
		t.Errorf("token validado = %q", a.validator.received)
	}
}

func TestStreamAcceptsTheAuthorizationHeader(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{})
	headers := http.Header{"Authorization": {"Bearer " + validToken}}

	if _, _, err := a.dial(t, []string{StreamSubprotocol}, headers); err != nil {
		t.Fatalf("Dial() error = %v", err)
	}
}

func TestStreamRejectsMissingOrAmbiguousTokens(t *testing.T) {
	tests := []struct {
		name      string
		protocols []string
		headers   http.Header
	}{
		{"sin token", []string{StreamSubprotocol}, nil},
		{"token inválido", protocolsWith("otro"), nil},
		{"bearer vacío", []string{StreamSubprotocol, BearerSubprotocolPrefix}, nil},
		{"dos tokens", append(protocolsWith(validToken), BearerSubprotocolPrefix+validToken), nil},
		{"token y Authorization", protocolsWith(validToken), http.Header{"Authorization": {"Bearer " + validToken}}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			a := newStreamAPI(t, &fakeSessionValidator{})

			_, resp, err := a.dial(t, tt.protocols, tt.headers)

			if err == nil || resp == nil || resp.StatusCode != http.StatusUnauthorized {
				t.Fatalf("quería 401, err = %v, resp = %v", err, resp)
			}
		})
	}
}

func TestStreamRejectsRequestsThatAreNotItsWebSocket(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{})

	t.Run("GET normal", func(t *testing.T) {
		req, _ := http.NewRequest(http.MethodGet, a.server.URL+streamPath, nil)
		req.Header.Set("Authorization", "Bearer "+validToken)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("status = %d, quería 400", resp.StatusCode)
		}
	})
	t.Run("sin el subprotocolo", func(t *testing.T) {
		_, resp, err := a.dial(t, []string{BearerSubprotocolPrefix + validToken}, nil)
		if err == nil || resp == nil || resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("quería 400, err = %v, resp = %v", err, resp)
		}
	})
}

func TestStreamRejectsOtherOrigins(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{})

	_, resp, err := a.dial(t, protocolsWith(validToken), http.Header{"Origin": {"https://otro-sitio.example"}})

	if err == nil || resp == nil || resp.StatusCode != http.StatusForbidden {
		t.Fatalf("quería 403, err = %v, resp = %v", err, resp)
	}
}

func TestStreamAnswers503WhenTheKeysAreUnavailable(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{err: fmt.Errorf("validar: %w", jwks.ErrKeysUnavailable)})

	_, resp, err := a.dial(t, protocolsWith(validToken), nil)

	if err == nil || resp == nil || resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("quería 503, err = %v, resp = %v", err, resp)
	}
}

func TestStreamClosesWith4001WhenTheTokenExpires(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{expiresAt: streamNow.Add(50 * time.Millisecond)})
	conn, _, err := a.dial(t, protocolsWith(validToken), nil)
	if err != nil {
		t.Fatalf("Dial() error = %v", err)
	}

	assertClosedWith(t, conn, closeTokenExpired)
}

func TestStreamClosesWith1001WhenTheReplicaShutsDown(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{})
	conn, _, err := a.dial(t, protocolsWith(validToken), nil)
	if err != nil {
		t.Fatalf("Dial() error = %v", err)
	}
	waitFor(t, a.feed.subscribed, "registrar la conexión")

	a.feed.Close()

	assertClosedWith(t, conn, websocket.StatusGoingAway)
}

func TestStreamClosesWith1008WhenTheUserHasTooManyConnections(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{})
	for range application.MaxSubscriptionsPerUser {
		if _, _, err := a.feed.Subscribe(userID); err != nil {
			t.Fatal(err)
		}
	}
	conn, _, err := a.dial(t, protocolsWith(validToken), nil)
	if err != nil {
		t.Fatalf("Dial() error = %v", err)
	}

	assertClosedWith(t, conn, websocket.StatusPolicyViolation)
}

func TestStreamFreesTheSlotWhenTheClientLeaves(t *testing.T) {
	a := newStreamAPI(t, &fakeSessionValidator{})
	conn, _, err := a.dial(t, protocolsWith(validToken), nil)
	if err != nil {
		t.Fatalf("Dial() error = %v", err)
	}
	waitFor(t, a.feed.subscribed, "registrar la conexión")

	_ = conn.Close(websocket.StatusNormalClosure, "")

	waitFor(t, a.feed.unsubscribed, "soltar la conexión")
}

func assertClosedWith(t *testing.T, conn *websocket.Conn, want websocket.StatusCode) {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	_, _, err := conn.Read(ctx)
	var closeErr websocket.CloseError
	if !errors.As(err, &closeErr) || closeErr.Code != want {
		t.Fatalf("cierre = %v, quería %d", err, want)
	}
}
