package application

import (
	"errors"
	"testing"
)

const (
	alice = "11111111-1111-4111-8111-111111111111"
	bob   = "22222222-2222-4222-8222-222222222222"
)

func TestFeedDeliversOnlyToTheRecipient(t *testing.T) {
	feed := NewFeed()
	aliceSub, cancelAlice, err := feed.Subscribe(alice)
	if err != nil {
		t.Fatalf("Subscribe(alice) error = %v", err)
	}
	defer cancelAlice()
	bobSub, cancelBob, err := feed.Subscribe(bob)
	if err != nil {
		t.Fatalf("Subscribe(bob) error = %v", err)
	}
	defer cancelBob()

	feed.Publish(alice, NotificationView{ID: "n-1"})

	select {
	case got := <-aliceSub.Notifications():
		if got.ID != "n-1" {
			t.Fatalf("alice recibió %q, quería n-1", got.ID)
		}
	default:
		t.Fatal("alice no recibió el aviso")
	}
	select {
	case got := <-bobSub.Notifications():
		t.Fatalf("bob recibió un aviso ajeno: %q", got.ID)
	default:
	}
}

func TestFeedDeliversToEveryConnectionOfTheUser(t *testing.T) {
	feed := NewFeed()
	first, cancelFirst, _ := feed.Subscribe(alice)
	defer cancelFirst()
	second, cancelSecond, _ := feed.Subscribe(alice)
	defer cancelSecond()

	feed.Publish(alice, NotificationView{ID: "n-1"})

	for i, sub := range []*Subscription{first, second} {
		select {
		case <-sub.Notifications():
		default:
			t.Fatalf("la conexión %d no recibió el aviso", i+1)
		}
	}
}

func TestFeedRejectsTooManyConnectionsOfTheSameUser(t *testing.T) {
	feed := NewFeed()
	for range MaxSubscriptionsPerUser {
		if _, _, err := feed.Subscribe(alice); err != nil {
			t.Fatalf("Subscribe() error = %v", err)
		}
	}

	if _, _, err := feed.Subscribe(alice); !errors.Is(err, ErrTooManySubscriptions) {
		t.Fatalf("Subscribe() error = %v, quería ErrTooManySubscriptions", err)
	}
	if _, cancel, err := feed.Subscribe(bob); err != nil {
		t.Fatalf("otro usuario no debería verse afectado: %v", err)
	} else {
		cancel()
	}
}

func TestFeedCancelClosesTheChannelAndFreesTheSlot(t *testing.T) {
	feed := NewFeed()
	sub, cancel, _ := feed.Subscribe(alice)

	cancel()
	cancel()

	if _, open := <-sub.Notifications(); open {
		t.Fatal("el canal debería quedar cerrado")
	}
	feed.Publish(alice, NotificationView{ID: "n-1"}) // no debe entrar en pánico con el canal cerrado
	for range MaxSubscriptionsPerUser {
		if _, _, err := feed.Subscribe(alice); err != nil {
			t.Fatalf("la baja debería liberar el lugar: %v", err)
		}
	}
}

func TestFeedDropsNotificationsForASlowConnection(t *testing.T) {
	feed := NewFeed()
	sub, cancel, _ := feed.Subscribe(alice)
	defer cancel()

	for range subscriptionBuffer + 5 {
		feed.Publish(alice, NotificationView{ID: "n"})
	}

	if got := len(sub.Notifications()); got != subscriptionBuffer {
		t.Fatalf("quedaron %d avisos esperando, quería %d", got, subscriptionBuffer)
	}
}

func TestFeedCloseEndsEveryConnectionAndRejectsNewOnes(t *testing.T) {
	feed := NewFeed()
	sub, cancel, _ := feed.Subscribe(alice)

	feed.Close()
	cancel() // dar de baja después de cerrar no debe entrar en pánico

	if _, open := <-sub.Notifications(); open {
		t.Fatal("el canal debería quedar cerrado")
	}
	if _, _, err := feed.Subscribe(alice); !errors.Is(err, ErrFeedClosed) {
		t.Fatalf("Subscribe() error = %v, quería ErrFeedClosed", err)
	}
}
