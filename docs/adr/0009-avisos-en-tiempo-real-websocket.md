# 0009 — Avisos en tiempo real por WebSocket

- **Estado:** Aceptado
- **Fecha:** 2026-12-01
- **Autores:** equipo del proyecto

## Contexto

El equipo pidió que el agente vea una solicitud de visita apenas el cliente la envía, sin recargar la página. Hasta
ahora el frontend consultaba `GET /api/v1/notifications` cada 30 s: el aviso llegaba, pero con hasta medio minuto de
demora.

Restricciones del proyecto que pesan en la decisión:

- El cliente entra solo por el gateway (regla de oro 2), que hoy borra `Upgrade` para que nadie abra túneles hacia los
  servicios.
- notification-service puede correr con varias réplicas. El aviso lo crea la réplica que consumió el evento, pero el
  usuario puede estar conectado a otra.
- Cada servicio valida el JWT por su cuenta (rule `seguridad`), y el navegador no puede mandar `Authorization` al abrir
  un WebSocket.

## Opciones consideradas

1. **Seguir con polling, más seguido:** simple, pero no es tiempo real y multiplica las consultas.
2. **Server-Sent Events:** un solo sentido, alcanza para avisos. Con `EventSource` tampoco se puede mandar
   `Authorization`, y el equipo pidió explícitamente WebSocket.
3. **WebSocket en notification-service, con reparto entre réplicas por PostgreSQL `LISTEN/NOTIFY`.**
4. **WebSocket con reparto por Kafka (un consumer group por réplica):** funciona, pero suma un consumidor por réplica y
   dos caminos para el mismo evento.
5. **Token del WebSocket en la URL (`?token=`):** termina en logs y en el historial; descartado.

## Decisión

Opción 3:

- notification-service expone `GET /api/v1/notifications/stream` (WebSocket, subprotocolo
  `inmobiliaria.notifications.v1`). Contrato en `contracts/openapi/notification-service.yaml` 1.3.0.
- El access token viaja como segundo subprotocolo, `bearer.<token>`. El servicio lo valida igual que en el resto de la
  API y nunca lo devuelve. Cierra con `4001` cuando el token vence, y el cliente se reconecta con uno renovado.
- Al guardar un aviso, en la misma transacción, el repositorio hace `pg_notify('notification_created', …)`. PostgreSQL
  lo entrega solo si la transacción confirma. Cada réplica escucha ese canal y se lo pasa a las conexiones abiertas de
  ese usuario (patrón Observer, `application.Feed`).
- El gateway deja pasar `Upgrade: websocket` **solo** en `GET /api/v1/notifications/stream`, lee el token del
  subprotocolo para validarlo y quita los timeouts de esa conexión. En el resto de las rutas sigue borrando `Upgrade`.
- El frontend se conecta al iniciar sesión y, ante cada mensaje, vuelve a leer la lista y el contador. El polling queda
  como respaldo mientras el canal está caído.

## Justificación

- `LISTEN/NOTIFY` ya está en la base del servicio: no suma infraestructura ni otro consumidor de Kafka, y como se emite
  dentro de la transacción, nunca avisa algo que no se guardó.
- El aviso sigue saliendo de los eventos de Kafka (ADR 0007): el WebSocket solo cambia cómo llega al navegador.
- El canal es de un solo sentido y el estado sigue en `GET /api/v1/notifications`: si se pierde un mensaje, la próxima
  lectura lo recupera.

## Consecuencias

- El agente ve la solicitud de visita al instante, igual que el resto de los avisos.
- Cada usuario conectado mantiene una conexión abierta contra el gateway y una réplica de notification-service (tope
  de 5 por usuario).
- `NOTIFY` lleva como máximo 8000 bytes: alcanza para un aviso (texto fijo y dos UUID).
- La CSP del frontend agrega el origen `ws://` del gateway en `connect-src`.
- Se actualizan `services/notification-service/CLAUDE.md`, `gateway/CLAUDE.md`, `frontend/CLAUDE.md` y
  `docs/patrones-de-diseno.md` (Observer).
