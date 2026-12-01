package application

import (
	"errors"
	"sync"
)

// MaxSubscriptionsPerUser acota las conexiones en vivo de un mismo usuario (pestañas o dispositivos), para que
// nadie agote la memoria de la réplica abriendo conexiones.
const MaxSubscriptionsPerUser = 5

// subscriptionBuffer son los avisos que esperan a una conexión lenta. Si se llena, el aviso se descarta: el
// canal en vivo solo avisa, y el cliente recupera todo con la lista (ADR 0009).
const subscriptionBuffer = 16

var (
	// ErrTooManySubscriptions indica que el usuario ya tiene el máximo de conexiones en vivo.
	ErrTooManySubscriptions = errors.New("demasiadas conexiones en vivo para el usuario")
	// ErrFeedClosed indica que la réplica se está apagando.
	ErrFeedClosed = errors.New("el canal de avisos está cerrado")
)

// Feed reparte cada aviso nuevo a las conexiones en vivo de su destinatario (patrón Observer). Lo alimenta la
// infraestructura cuando la base confirma un aviso, sin importar qué réplica lo creó.
type Feed struct {
	mu     sync.Mutex
	subs   map[string]map[*Subscription]struct{}
	closed bool
}

// Subscription es una conexión en vivo. Notifications se cierra al cancelarla o al cerrarse el Feed.
type Subscription struct {
	userID        string
	notifications chan NotificationView
}

// Notifications entrega los avisos nuevos del usuario.
func (s *Subscription) Notifications() <-chan NotificationView {
	return s.notifications
}

// NewFeed arma el reparto.
func NewFeed() *Feed {
	return &Feed{subs: make(map[string]map[*Subscription]struct{})}
}

// Subscribe registra una conexión en vivo del usuario. La función devuelta la da de baja; llamarla dos veces
// no hace nada.
func (f *Feed) Subscribe(userID string) (*Subscription, func(), error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.closed {
		return nil, nil, ErrFeedClosed
	}
	if len(f.subs[userID]) >= MaxSubscriptionsPerUser {
		return nil, nil, ErrTooManySubscriptions
	}
	sub := &Subscription{userID: userID, notifications: make(chan NotificationView, subscriptionBuffer)}
	if f.subs[userID] == nil {
		f.subs[userID] = make(map[*Subscription]struct{})
	}
	f.subs[userID][sub] = struct{}{}

	var once sync.Once
	return sub, func() { once.Do(func() { f.unsubscribe(sub) }) }, nil
}

func (f *Feed) unsubscribe(sub *Subscription) {
	f.mu.Lock()
	defer f.mu.Unlock()
	userSubs, ok := f.subs[sub.userID]
	if !ok {
		return
	}
	if _, ok := userSubs[sub]; !ok {
		return
	}
	delete(userSubs, sub)
	if len(userSubs) == 0 {
		delete(f.subs, sub.userID)
	}
	close(sub.notifications)
}

// Publish entrega el aviso a las conexiones de su destinatario. Nunca bloquea: si una conexión no da abasto,
// pierde ese aviso y lo verá al recargar la lista.
func (f *Feed) Publish(recipientID string, notification NotificationView) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for sub := range f.subs[recipientID] {
		select {
		case sub.notifications <- notification:
		default:
		}
	}
}

// Close cierra todas las conexiones: la réplica se apaga y los clientes se reconectan a otra.
func (f *Feed) Close() {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.closed {
		return
	}
	f.closed = true
	for userID, userSubs := range f.subs {
		for sub := range userSubs {
			close(sub.notifications)
		}
		delete(f.subs, userID)
	}
}
