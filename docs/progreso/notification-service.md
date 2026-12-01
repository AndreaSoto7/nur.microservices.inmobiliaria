# Progreso — notification-service

- **Responsable:** @Tiesol
- **Stack:** Go
- **Instrucciones:** [`services/notification-service/CLAUDE.md`](../../services/notification-service/CLAUDE.md)

## Historial

| Tipo | Qué se hizo | PR |
|---|---|---|
| feat | Avisos en tiempo real (ADR 0009): WebSocket `GET /api/v1/notifications/stream` con el token como subprotocolo, reparto entre réplicas con `LISTEN/NOTIFY` en la misma transacción del aviso, `Feed` (Observer) con tope de 5 conexiones por usuario y cierre `4001` al vencer el token. Variable `WS_ALLOWED_ORIGINS`. Contrato 1.3.0 | _(pendiente)_ |
| feat | Borrar un aviso (`DELETE /notifications/{id}`, solo su destinatario; el evento que lo creó no lo vuelve a crear). Contrato 1.2.0 | _(pendiente)_ |
| feat | Avisos de contrapropuesta: `VISIT_TIME_PROPOSED` al cliente, `VISIT_TIME_PROPOSED_BY_CLIENT` y `VISIT_PROPOSAL_ACCEPTED` al agente. Migración `0005`. Probado contra el stack real | _(pendiente)_ |
| feat | Aviso `INQUIRY_REPLIED` al cliente cuando el agente responde su consulta (`InquiryReplied`). Migración `0004` | _(pendiente)_ |
| feat | Aviso de visita realizada para el cliente. Probado contra el stack real: se marcó desde la pantalla del agente | #108 |
| docs | Contrato del aviso de visita realizada: tipo nuevo, consumidor en el catálogo y ADR 0007 | #107 |
| feat | Avisos de consultas y visitas: programada, rechazada y cancelada para el cliente; consulta recibida y cancelación del cliente para el agente. Probado contra el stack real | #105 |
| docs | Contrato de los avisos de consultas y visitas: tipos nuevos, consumidores en el catálogo y ADR 0007 | #104 |
| docs | ADR 0007: se retoma el servicio, con avisos solo dentro de la app. Diseño, base y progreso | #73 |
| feat | Contrato OpenAPI (listar y marcar como leído) y consumidores en el catálogo de eventos | #74 |
| chore | Scaffold: config, `/health` y `/health/ready`, registro en Consul con baja, problem+json, correlation-id, logs JSON, Dockerfile y lint | #75 |
| feat | Dominio (`Notification`) y casos de uso: políticas ante eventos, marcar como leído y listar | #76 |
| feat | Persistencia: migraciones con advisory lock y repositorio con pgx, con el aviso y el evento en una sola transacción | #77 |
| fix | Test inestable de paginación: el repositorio falso no desempataba el orden, a diferencia del real | #78 |
| feat | Validación del access token con el JWKS de identity, con caché, recarga limitada y renovación cada 5 minutos | #80 |
| feat | API: listar mis avisos (paginado, con filtro `unread`) y marcarlos como leídos, con JWT | #82 |
| feat | Consumidor de Kafka: `UserRegistered`, `VisitRequested` y `PropertyReserved` crean avisos. Idempotente, con 3 reintentos y DLQ | #84 |
| feat | Servicio y base en el compose | #85 |

## Pendientes

**Base**

- [x] Contrato `contracts/openapi/notification-service.yaml` y consumidores en `contracts/events/README.md`
- [x] Scaffold: capas, health, Consul, problem+json, correlation-id, Dockerfile y lint
- [x] Servicio y base en el compose

**Avisos (enunciado: solicitudes, visitas y cambios relevantes)**

- [x] Dominio: `Notification`, con sus reglas y tests
- [x] Casos de uso: `NotifyOnEvent`, `MarkNotificationRead` y `ListNotifications`
- [x] Persistencia y API: listar mis avisos y marcarlos como leídos
- [x] Consumir `UserRegistered`, `VisitRequested` y `PropertyReserved` (idempotente, con DLQ)
- [x] Consumir `InquiryReceived`, `VisitScheduled`, `VisitRejected`, `VisitCancelled` y `VisitCompleted`

**Depende de otros**

- Pantalla de avisos: hecha en #95.
- Ruta `/api/v1/notifications/**` en el gateway: hecha en #71.
