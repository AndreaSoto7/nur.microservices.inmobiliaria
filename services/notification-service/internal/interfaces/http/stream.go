package httpapi

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"

	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/services/notification-service/internal/application"
	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/services/notification-service/internal/infrastructure/jwks"
)

const (
	// StreamSubprotocol es el subprotocolo del WebSocket de avisos (contrato 1.3.0).
	StreamSubprotocol = "inmobiliaria.notifications.v1"
	// BearerSubprotocolPrefix antecede al access token en Sec-WebSocket-Protocol: el navegador no puede mandar
	// Authorization al abrir un WebSocket.
	BearerSubprotocolPrefix = "bearer."

	streamPingEvery    = 25 * time.Second
	streamWriteTimeout = 10 * time.Second
	// El cliente no manda nada: lo que llegue se descarta, y un mensaje grande corta la conexión.
	streamReadLimit = 1 << 10

	closeTokenExpired websocket.StatusCode = 4001
)

// SessionValidator valida el token y dice cuándo vence. Lo implementa jwks.Validator.
type SessionValidator interface {
	ValidateSession(ctx context.Context, token string) (string, time.Time, error)
}

// NotificationFeed registra conexiones en vivo. Lo implementa application.Feed.
type NotificationFeed interface {
	Subscribe(userID string) (*application.Subscription, func(), error)
}

// StreamDependencies es lo que necesita el WebSocket de avisos.
type StreamDependencies struct {
	Validator SessionValidator
	Feed      NotificationFeed
	// AllowedOrigins son los host:puerto del frontend que pueden abrir el WebSocket.
	AllowedOrigins []string
	Now            func() time.Time
}

type streamMessage struct {
	Type         string               `json:"type"`
	Notification notificationResponse `json:"notification"`
}

// streamNotifications abre el WebSocket y manda cada aviso nuevo del dueño del token hasta que el cliente se
// va, el token vence o la réplica se apaga (ADR 0009).
func streamNotifications(deps Dependencies) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		stream := deps.Stream
		if !isWebSocketUpgrade(r) || !offersSubprotocol(r, StreamSubprotocol) {
			writeProblem(w, r, problemStreamBadRequest)
			return
		}
		token, ok := streamToken(r)
		if !ok {
			writeUnauthorized(w, r)
			return
		}
		userID, expiresAt, err := stream.Validator.ValidateSession(r.Context(), token)
		switch {
		case errors.Is(err, jwks.ErrKeysUnavailable):
			deps.Logger.Warn("no se pudo validar el token: JWKS no disponible",
				"error", err, "correlationId", r.Header.Get(CorrelationHeader))
			writeProblem(w, r, problemUnavailable)
			return
		case err != nil:
			writeUnauthorized(w, r)
			return
		}

		// La conexión dura más que los timeouts del servidor, pensados para una request.
		controller := http.NewResponseController(w)
		_ = controller.SetReadDeadline(time.Time{})
		_ = controller.SetWriteDeadline(time.Time{})
		conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{
			Subprotocols:   []string{StreamSubprotocol},
			OriginPatterns: stream.AllowedOrigins,
		})
		if err != nil {
			// Accept ya respondió (403 si el origen no es del frontend).
			return
		}
		conn.SetReadLimit(streamReadLimit)

		sub, unsubscribe, err := stream.Feed.Subscribe(userID)
		switch {
		case errors.Is(err, application.ErrTooManySubscriptions):
			_ = conn.Close(websocket.StatusPolicyViolation, "demasiadas conexiones abiertas")
			return
		case err != nil:
			_ = conn.Close(websocket.StatusGoingAway, "el servicio se está apagando")
			return
		}
		defer unsubscribe()

		serveStream(r.Context(), conn, sub, stream.Now, expiresAt)
	}
}

// serveStream es el ciclo de una conexión abierta.
func serveStream(ctx context.Context, conn *websocket.Conn, sub *application.Subscription, now func() time.Time, expiresAt time.Time) {
	clientGone := discardIncoming(ctx, conn)
	ping := time.NewTicker(streamPingEvery)
	defer ping.Stop()
	expiry := time.NewTimer(expiresAt.Sub(now()))
	defer expiry.Stop()

	for {
		select {
		case <-clientGone.Done():
			_ = conn.CloseNow()
			return
		case view, open := <-sub.Notifications():
			if !open {
				_ = conn.Close(websocket.StatusGoingAway, "el servicio se está apagando")
				return
			}
			if err := writeWithTimeout(ctx, func(ctx context.Context) error {
				return wsjson.Write(ctx, conn, streamMessage{Type: "notification.created", Notification: toNotificationResponse(view)})
			}); err != nil {
				_ = conn.CloseNow()
				return
			}
		case <-ping.C:
			if err := writeWithTimeout(ctx, conn.Ping); err != nil {
				_ = conn.CloseNow()
				return
			}
		case <-expiry.C:
			_ = conn.Close(closeTokenExpired, "el token venció")
			return
		}
	}
}

// discardIncoming lee (y descarta) lo que mande el cliente: así se procesan los pong y el cierre. El contexto
// devuelto se cancela cuando el cliente se va.
func discardIncoming(ctx context.Context, conn *websocket.Conn) context.Context {
	readCtx, cancel := context.WithCancel(ctx)
	go func() {
		defer cancel()
		for {
			if _, _, err := conn.Read(readCtx); err != nil {
				return
			}
		}
	}()
	return readCtx
}

func writeWithTimeout(ctx context.Context, write func(context.Context) error) error {
	writeCtx, cancel := context.WithTimeout(ctx, streamWriteTimeout)
	defer cancel()
	return write(writeCtx)
}

func isWebSocketUpgrade(r *http.Request) bool {
	return r.Method == http.MethodGet && headerHasToken(r, "Connection", "upgrade") &&
		headerHasToken(r, "Upgrade", "websocket")
}

func offersSubprotocol(r *http.Request, protocol string) bool {
	for _, offered := range subprotocols(r) {
		if offered == protocol {
			return true
		}
	}
	return false
}

// streamToken toma el token de Authorization o, si no viene, del subprotocolo bearer.<token>. Rechaza las dos
// formas juntas, o dos tokens: no debe quedar duda de cuál se validó.
func streamToken(r *http.Request) (string, bool) {
	var fromProtocol []string
	for _, offered := range subprotocols(r) {
		if token, found := strings.CutPrefix(offered, BearerSubprotocolPrefix); found {
			fromProtocol = append(fromProtocol, token)
		}
	}
	hasAuthorization := len(r.Header.Values("Authorization")) > 0
	switch {
	case hasAuthorization && len(fromProtocol) == 0:
		return bearerToken(r)
	case !hasAuthorization && len(fromProtocol) == 1 && fromProtocol[0] != "":
		return fromProtocol[0], true
	default:
		return "", false
	}
}

func subprotocols(r *http.Request) []string {
	var protocols []string
	for _, header := range r.Header.Values("Sec-WebSocket-Protocol") {
		for item := range strings.SplitSeq(header, ",") {
			if trimmed := strings.TrimSpace(item); trimmed != "" {
				protocols = append(protocols, trimmed)
			}
		}
	}
	return protocols
}

func headerHasToken(r *http.Request, name, token string) bool {
	for _, header := range r.Header.Values(name) {
		for item := range strings.SplitSeq(header, ",") {
			if strings.EqualFold(strings.TrimSpace(item), token) {
				return true
			}
		}
	}
	return false
}
