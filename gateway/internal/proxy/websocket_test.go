package proxy

import (
	"bufio"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/gateway/internal/discovery"
	"github.com/AndreaSoto7/nur.microservices.inmobiliaria/gateway/internal/middleware"
)

const (
	streamPath      = "/api/v1/notifications/stream"
	shortServerWait = 150 * time.Millisecond
	webSocketHello  = "Sec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n"
)

// headerSpy guarda los headers que recibió el servicio; se leen desde el test y se escriben desde el backend.
type headerSpy struct {
	mu     sync.Mutex
	header http.Header
}

func (s *headerSpy) set(header http.Header) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.header = header.Clone()
}

func (s *headerSpy) get(key string) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.header.Get(key)
}

// echoWebSocketBackend acepta el Upgrade y devuelve cada línea que recibe, como haría un WebSocket abierto.
func echoWebSocketBackend(t *testing.T, spy *headerSpy) *httptest.Server {
	return newBackend(t, func(w http.ResponseWriter, r *http.Request) {
		spy.set(r.Header)
		if !strings.EqualFold(r.Header.Get("Upgrade"), "websocket") {
			w.WriteHeader(http.StatusOK)
			return
		}
		conn, buffered, err := http.NewResponseController(w).Hijack()
		if err != nil {
			t.Errorf("Hijack() error = %v", err)
			return
		}
		defer conn.Close()
		_, _ = io.WriteString(conn, "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"+
			"Sec-WebSocket-Protocol: inmobiliaria.notifications.v1\r\n\r\n")
		for {
			line, err := buffered.ReadString('\n')
			if err != nil {
				return
			}
			_, _ = io.WriteString(conn, line)
		}
	})
}

// gatewayWithShortTimeouts imita los timeouts del servidor real, acortados: el WebSocket debe sobrevivirlos.
func gatewayWithShortTimeouts(t *testing.T, backend *httptest.Server) *httptest.Server {
	t.Helper()
	picker := newSpyPicker(map[string][]discovery.Instance{"notification-service": {instanceOf(backend)}})
	handler := New(picker, Options{UpstreamTimeout: upstreamWait, AuthReadTimeout: authReadWait, MaxImageBodyBytes: imageBodyLimit},
		slog.New(slog.DiscardHandler))
	server := httptest.NewUnstartedServer(middleware.Routing(handler))
	server.Config.ReadTimeout = shortServerWait
	server.Config.WriteTimeout = shortServerWait
	server.Start()
	t.Cleanup(server.Close)
	return server
}

func TestWebSocketReachesTheNotificationStreamAndOutlivesServerTimeouts(t *testing.T) {
	spy := &headerSpy{}
	gateway := gatewayWithShortTimeouts(t, echoWebSocketBackend(t, spy))
	conn, err := net.Dial("tcp", strings.TrimPrefix(gateway.URL, "http://"))
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	_, _ = io.WriteString(conn, "GET "+streamPath+" HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n"+
		webSocketHello+"Sec-WebSocket-Protocol: inmobiliaria.notifications.v1, bearer.abc\r\n\r\n")
	reader := bufio.NewReader(conn)
	_ = conn.SetReadDeadline(time.Now().Add(5 * time.Second))
	resp, err := http.ReadResponse(reader, nil)
	if err != nil {
		t.Fatal(err)
	}
	if resp.StatusCode != http.StatusSwitchingProtocols {
		t.Fatalf("status = %d, quería 101", resp.StatusCode)
	}
	if got := spy.get("Sec-WebSocket-Protocol"); got != "inmobiliaria.notifications.v1, bearer.abc" {
		t.Errorf("Sec-WebSocket-Protocol en el servicio = %q", got)
	}

	// Pasado el ReadTimeout y el WriteTimeout del servidor, la conexión sigue viva.
	time.Sleep(3 * shortServerWait)
	if _, err := io.WriteString(conn, "hola\n"); err != nil {
		t.Fatalf("la conexión se cortó: %v", err)
	}
	line, err := reader.ReadString('\n')
	if err != nil || line != "hola\n" {
		t.Fatalf("eco = %q, err = %v", line, err)
	}
}

// En la ruta del WebSocket solo pasa "Upgrade: websocket": h2c seguiría abriendo un túnel.
func TestOtherUpgradesAreStrippedOnTheStream(t *testing.T) {
	spy := &headerSpy{}
	gateway, _ := gatewayTo(t, map[string]*httptest.Server{"notification-service": echoWebSocketBackend(t, spy)})

	resp := rawRequest(t, gateway, "GET "+streamPath+" HTTP/1.1\r\nHost: x\r\n"+
		"Connection: Upgrade, HTTP2-Settings\r\nUpgrade: h2c\r\nHTTP2-Settings: AAMAAABkAAQAAP__\r\n\r\n")

	if resp.StatusCode != http.StatusOK || spy.get("Upgrade") != "" {
		t.Errorf("status = %d, Upgrade en el servicio = %q", resp.StatusCode, spy.get("Upgrade"))
	}
}

// Fuera de la ruta del WebSocket, ni siquiera "Upgrade: websocket" pasa.
func TestWebSocketUpgradeIsStrippedOnOtherRoutes(t *testing.T) {
	spy := &headerSpy{}
	gateway, _ := gatewayTo(t, map[string]*httptest.Server{"notification-service": echoWebSocketBackend(t, spy)})

	resp := rawRequest(t, gateway, "GET /api/v1/notifications HTTP/1.1\r\nHost: x\r\n"+
		"Connection: Upgrade\r\nUpgrade: websocket\r\n"+webSocketHello+"\r\n")

	if resp.StatusCode != http.StatusOK || spy.get("Upgrade") != "" {
		t.Errorf("status = %d, Upgrade en el servicio = %q", resp.StatusCode, spy.get("Upgrade"))
	}
}
