package postgres

import (
	"context"
	"log/slog"
	"os"
	"sync"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/services/notification-service/internal/application"
)

type published struct {
	recipientID  string
	notification application.NotificationView
}

type fakePublisher struct {
	mu   sync.Mutex
	got  []published
	seen chan struct{}
}

func newFakePublisher() *fakePublisher {
	return &fakePublisher{seen: make(chan struct{}, 10)}
}

func (f *fakePublisher) Publish(recipientID string, notification application.NotificationView) {
	f.mu.Lock()
	f.got = append(f.got, published{recipientID, notification})
	f.mu.Unlock()
	f.seen <- struct{}{}
}

func (f *fakePublisher) all() []published {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]published(nil), f.got...)
}

func TestDispatchPublishesToTheRecipient(t *testing.T) {
	publisher := newFakePublisher()
	listener := NewListener(nil, publisher, slog.New(slog.DiscardHandler))

	listener.dispatch(`{"id":"n-1","recipientId":"` + userA + `","type":"VISIT_REQUESTED","message":"Hola",` +
		`"propertyId":"` + property + `","createdAt":"2026-11-06T12:00:00Z"}`)

	got := publisher.all()
	if len(got) != 1 || got[0].recipientID != userA {
		t.Fatalf("publicado = %+v", got)
	}
	view := got[0].notification
	if view.ID != "n-1" || view.Type != "VISIT_REQUESTED" || view.PropertyID != property || view.VisitID != "" ||
		!view.CreatedAt.Equal(testNow) {
		t.Errorf("aviso = %+v", view)
	}
}

func TestDispatchDiscardsUnreadablePayloads(t *testing.T) {
	publisher := newFakePublisher()
	listener := NewListener(nil, publisher, slog.New(slog.DiscardHandler))

	listener.dispatch(`no es json`)
	listener.dispatch(`{"id":"n-1"}`)

	if got := publisher.all(); len(got) != 0 {
		t.Fatalf("no debería publicar nada: %+v", got)
	}
}

// Contra PostgreSQL real: el aviso guardado llega por NOTIFY, y el evento repetido no avisa dos veces.
func TestSavedNotificationReachesTheListenerOnce(t *testing.T) {
	repository, _ := newRepository(t)
	publisher := newFakePublisher()
	connect := func(ctx context.Context) (*pgx.Conn, error) {
		return pgx.Connect(ctx, os.Getenv("TEST_DATABASE_URL"))
	}
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	listening := make(chan struct{})
	listener := NewListener(func(ctx context.Context) (*pgx.Conn, error) {
		conn, err := connect(ctx)
		if err == nil {
			defer close(listening)
		}
		return conn, err
	}, publisher, slog.New(slog.DiscardHandler))
	go listener.Run(ctx)
	<-listening
	time.Sleep(200 * time.Millisecond) // que el LISTEN llegue antes que el aviso

	notification := newNotification(t, userA, testNow)
	for range 2 {
		if err := repository.SaveForEvent(context.Background(), eventOne, notification); err != nil {
			t.Fatal(err)
		}
	}

	select {
	case <-publisher.seen:
	case <-time.After(3 * time.Second):
		t.Fatal("el aviso no llegó por NOTIFY")
	}
	time.Sleep(200 * time.Millisecond)
	got := publisher.all()
	if len(got) != 1 {
		t.Fatalf("avisos recibidos = %d, quería 1", len(got))
	}
	if got[0].recipientID != userA || got[0].notification.ID != notification.ID() ||
		got[0].notification.VisitID != visit {
		t.Errorf("recibido = %+v", got[0])
	}
}
