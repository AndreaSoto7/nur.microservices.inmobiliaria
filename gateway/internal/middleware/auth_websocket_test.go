package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

const streamPath = "/api/v1/notifications/stream"

// El navegador no puede mandar Authorization al abrir un WebSocket: en esa ruta el token llega como
// subprotocolo (ADR 0009). El header queda intacto para que el servicio valide el mismo token.
func TestAuthReadsTheTokenFromTheSubprotocolOnTheStream(t *testing.T) {
	validator := &fakeValidator{}
	req := httptest.NewRequest(http.MethodGet, streamPath, nil)
	req.Header.Set("Sec-WebSocket-Protocol", "inmobiliaria.notifications.v1, bearer.abc.def.ghi")

	rec, reached := serveAuth(validator, req)

	if reached == nil {
		t.Fatalf("la request no llegó al proxy (status %d)", rec.Code)
	}
	if len(validator.received) != 1 || validator.received[0] != "abc.def.ghi" {
		t.Errorf("token validado = %v", validator.received)
	}
	if got := reached.Header.Get("Sec-WebSocket-Protocol"); got != "inmobiliaria.notifications.v1, bearer.abc.def.ghi" {
		t.Errorf("Sec-WebSocket-Protocol = %q: debe llegar intacto", got)
	}
}

func TestAuthStillAcceptsAuthorizationOnTheStream(t *testing.T) {
	validator := &fakeValidator{}
	req := httptest.NewRequest(http.MethodGet, streamPath, nil)
	req.Header.Set("Authorization", "Bearer abc")
	req.Header.Set("Sec-WebSocket-Protocol", "inmobiliaria.notifications.v1")

	if _, reached := serveAuth(validator, req); reached == nil {
		t.Fatal("la request no llegó al proxy")
	}
}

func TestAuthRejectsMissingOrAmbiguousStreamTokens(t *testing.T) {
	tests := []struct {
		name, authorization, protocols string
	}{
		{"sin token", "", "inmobiliaria.notifications.v1"},
		{"bearer vacío", "", "inmobiliaria.notifications.v1, bearer."},
		{"dos tokens", "", "inmobiliaria.notifications.v1, bearer.uno, bearer.dos"},
		{"token y Authorization", "Bearer uno", "inmobiliaria.notifications.v1, bearer.dos"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			validator := &fakeValidator{}
			req := httptest.NewRequest(http.MethodGet, streamPath, nil)
			if tt.authorization != "" {
				req.Header.Set("Authorization", tt.authorization)
			}
			req.Header.Set("Sec-WebSocket-Protocol", tt.protocols)

			rec, reached := serveAuth(validator, req)

			if reached != nil || rec.Code != http.StatusUnauthorized {
				t.Fatalf("quería 401, status = %d, llegó = %v", rec.Code, reached != nil)
			}
		})
	}
}

// Fuera del WebSocket, el subprotocolo no sirve como credencial.
func TestAuthIgnoresTheSubprotocolOutsideTheStream(t *testing.T) {
	validator := &fakeValidator{}
	req := httptest.NewRequest(http.MethodGet, "/api/v1/notifications", nil)
	req.Header.Set("Sec-WebSocket-Protocol", "bearer.abc")

	rec, reached := serveAuth(validator, req)

	if reached != nil || rec.Code != http.StatusUnauthorized {
		t.Fatalf("quería 401, status = %d", rec.Code)
	}
}
