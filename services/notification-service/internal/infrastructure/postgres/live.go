package postgres

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/services/notification-service/internal/application"
	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/services/notification-service/internal/domain"
)

// createdChannel es el canal de LISTEN/NOTIFY por el que cada réplica se entera de los avisos nuevos, sin
// importar cuál los creó (ADR 0009).
const createdChannel = "notification_created"

const (
	listenRetryMin = time.Second
	listenRetryMax = 30 * time.Second
)

// createdPayload es lo que viaja por NOTIFY. Es interno del servicio, y entra holgado en los 8000 bytes que
// admite PostgreSQL: el texto del aviso es fijo y corto.
type createdPayload struct {
	ID          string    `json:"id"`
	RecipientID string    `json:"recipientId"`
	Type        string    `json:"type"`
	Message     string    `json:"message"`
	PropertyID  string    `json:"propertyId,omitempty"`
	VisitID     string    `json:"visitId,omitempty"`
	CreatedAt   time.Time `json:"createdAt"`
}

// notifyCreated anuncia el aviso dentro de la transacción que lo guarda: PostgreSQL entrega el NOTIFY solo si
// la transacción confirma, así nunca se avisa algo que no se guardó.
func notifyCreated(ctx context.Context, tx pgx.Tx, notification *domain.Notification) error {
	payload, err := json.Marshal(createdPayload{
		ID:          notification.ID(),
		RecipientID: notification.RecipientID(),
		Type:        string(notification.Type()),
		Message:     notification.Message(),
		PropertyID:  notification.PropertyID(),
		VisitID:     notification.VisitID(),
		CreatedAt:   notification.CreatedAt().UTC(),
	})
	if err != nil {
		return fmt.Errorf("armar el anuncio del aviso: %w", err)
	}
	if _, err := tx.Exec(ctx, `SELECT pg_notify($1, $2)`, createdChannel, string(payload)); err != nil {
		return fmt.Errorf("anunciar el aviso: %w", err)
	}
	return nil
}

// Publisher recibe cada aviso confirmado. Lo implementa application.Feed.
type Publisher interface {
	Publish(recipientID string, notification application.NotificationView)
}

// Listener escucha los avisos nuevos con una conexión propia (LISTEN la ocupa entera) y los pasa al Feed.
type Listener struct {
	connect   func(ctx context.Context) (*pgx.Conn, error)
	publisher Publisher
	logger    *slog.Logger
}

// NewListener arma el listener. connect abre una conexión aparte del pool.
func NewListener(connect func(ctx context.Context) (*pgx.Conn, error), publisher Publisher, logger *slog.Logger) *Listener {
	return &Listener{connect: connect, publisher: publisher, logger: logger}
}

// Run escucha hasta que se cancela ctx. Si la conexión se cae, reintenta con espera creciente: mientras tanto
// el canal en vivo calla, pero el frontend sigue leyendo la lista.
func (l *Listener) Run(ctx context.Context) {
	wait := listenRetryMin
	for ctx.Err() == nil {
		listened, err := l.listen(ctx)
		if ctx.Err() != nil {
			return
		}
		if listened {
			wait = listenRetryMin
		}
		l.logger.Warn("se cortó la escucha de avisos nuevos; se reintenta", "error", err, "retryIn", wait.String())
		select {
		case <-ctx.Done():
			return
		case <-time.After(wait):
		}
		wait = min(wait*2, listenRetryMax)
	}
}

// listen devuelve si llegó a escuchar, para reiniciar la espera de reintento.
func (l *Listener) listen(ctx context.Context) (bool, error) {
	conn, err := l.connect(ctx)
	if err != nil {
		return false, fmt.Errorf("conectar para escuchar: %w", err)
	}
	defer func() {
		closeCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
		defer cancel()
		_ = conn.Close(closeCtx)
	}()
	if _, err := conn.Exec(ctx, "LISTEN "+createdChannel); err != nil {
		return false, fmt.Errorf("LISTEN: %w", err)
	}
	for {
		notification, err := conn.WaitForNotification(ctx)
		if err != nil {
			return true, fmt.Errorf("esperar avisos: %w", err)
		}
		l.dispatch(notification.Payload)
	}
}

func (l *Listener) dispatch(raw string) {
	var payload createdPayload
	if err := json.Unmarshal([]byte(raw), &payload); err != nil || payload.RecipientID == "" {
		l.logger.Warn("anuncio de aviso ilegible; se descarta")
		return
	}
	l.publisher.Publish(payload.RecipientID, application.NotificationView{
		ID:         payload.ID,
		Type:       payload.Type,
		Message:    payload.Message,
		PropertyID: payload.PropertyID,
		VisitID:    payload.VisitID,
		CreatedAt:  payload.CreatedAt,
	})
}
