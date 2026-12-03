# Progreso — frontend

- **Responsable:** _(completar)_
- **Stack:** React + Vite + TypeScript (ADR 0004)
- **Instrucciones:** [`frontend/CLAUDE.md`](../../frontend/CLAUDE.md)

## Historial

| Tipo | Qué se hizo | PR |
|---|---|---|
| feat | Paginación revisada en todas las listas: las notas de una oportunidad (antes, hasta 100 de una) se paginan de a 10. `Pagination` admite un `label` propio. Las demás listas ya paginaban, y las colecciones del backend admiten `page` y `size` | #149 |
| feat | Administración de publicaciones (`/admin/properties`): las de todos los agentes con su nombre, filtro por estado y agente, pausar, volver a publicar, eliminar borradores con confirmación y editar título, descripción, precio, zona y dirección. Probado contra el stack como admin | #148 |
| feat | Avisos en tiempo real (ADR 0009): WebSocket de avisos con el token como subprotocolo, reconexión con espera creciente y renovación del token ante `4001`. Cada aviso refresca el contador, el anuncio y la lista que cambió (la solicitud de visita aparece sola en la pantalla del agente). El polling de 30 s queda solo mientras el canal está caído. La CSP permite `API_WS_ORIGIN`. Probado contra el stack: el aviso y la fila nueva aparecen en menos de un segundo | #145 |
| feat | Rediseño visual: parte pública con el diseño del template de Figma "Rent & Buy" (cabecera blanca, portada con ciudad de noche y buscador con pestañas Alquiler/Venta, zonas en círculos con foto, tarjetas con etiquetas e íconos, precios del mapa en rojo, pie con tarjetas de acción) y paneles de agente y admin con el de TailAdmin (menú lateral con íconos, listas e insignias). Fuente Poppins, paleta roja y `PanelLayout` compartido. Solo presentación: lógica, filtros, mapa y rutas igual | #141 |
| feat | El frontend nuevo (antes `frontend-lab/`) reemplaza al anterior en `frontend/` y se sirve en el 5173: mapa, asistente de propiedad, visitas con contrapropuesta, contacto del interesado, aviso emergente de avisos nuevos, nombre y apellido. La CSP de nginx permite los mosaicos del mapa. Probado en Chrome contra el stack | _(pendiente)_ |
| test | Corregir el `Blob` simulado de la galería privada para jsdom. Frontend unificado: 304 pruebas, build y lint aprobados; edición, foto privada y publicación verificadas en navegador contra el Compose con mapa | local, pendiente de PR |
| feat | Cabecera más limpia: enlace a Inicio, campanita de avisos y menú con el nombre del usuario para Favoritos, Mi cuenta y Cerrar sesión. Probado en navegador y a 390 px | #119 |
| feat | Panel de administrador: lista de usuarios con filtro por rol, cambiar roles, desactivar y activar. Probado contra el stack real, en navegador y con CSP | #117 |
| feat | Las visitas muestran el título que trae `propertyTitle`: ya no sale "Propiedad no disponible" al venderse o alquilarse la propiedad, ni se pide cada título aparte. Probado contra el stack real | #114 |
| fix | Los motivos automáticos de una visita se muestran en español, y no como `PROPERTY_UNAVAILABLE` | #110 |
| feat | El aviso de visita realizada lleva a mis visitas. Probados contra el stack real, en navegador: marcar realizada, marcar alquilada y el catálogo con datos | #109 |
| feat | Cada aviso lleva a su pantalla según el tipo: mis visitas, solicitudes, consultas o la propiedad | #106 |
| feat | Oportunidades: agregar notas y cerrar como ganada o perdida. Probada contra el stack real la cadena completa: cerrar como ganada reserva la propiedad por evento y avisa al agente | #101 |
| feat | Consultas recibidas: quién preguntó, sobre qué propiedad, y el mensaje con sus datos de contacto al abrirla. Probado contra visit real | #100 |
| feat | Panel de agente con menú propio y solicitudes de visita: programar, rechazar, cancelar y marcar realizada. Probado contra visit real, salvo marcar realizada, que exige que haya terminado el horario | #99 |
| feat | Mis visitas: lista con estados y filtro, y cancelar una visita programada. Probado contra visit real | #98 |
| feat | Enviar una consulta y solicitar una visita desde el detalle, con `Idempotency-Key`. Probado contra visit real, hasta el aviso que recibe el agente | #97 |
| feat | Avisos: página con filtro de no leídos, marcar como leído y contador en la cabecera | #95 |
| feat | Favoritos: botón en el detalle y página propia con paginación. Probado contra listing real, en navegador y con CSP | #94 |
| feat | Mis propiedades (agente), parte 3: características, subida de fotos y requisitos para publicar. Probado de punta a punta contra listing real, en navegador y con CSP | #93 |
| feat | Mis propiedades (agente), parte 2: crear un borrador y editar sus datos, precio y ubicación | #92 |
| feat | Mis propiedades (agente), parte 1: lista con filtro por estado y cambios de estado, con confirmación si son irreversibles. El cliente HTTP ahora admite headers propios, multipart y 201 sin body | #91 |
| feat | Mejora visual, parte 2: buscador con "Más filtros", orden junto a los resultados, esqueleto de carga, estado vacío sin filtros y convenciones en `docs/convenciones-frontend.md` | #89 |
| feat | Mejora visual, parte 1: paleta y tokens, cabecera, detalle de propiedad, ingreso, registro, mi cuenta y favicon propio | #88 |
| feat | Catálogo público con filtros en la URL (zona, tipo, operación, precio, dormitorios, características), orden y paginación, y detalle de propiedad con galería | #49 |
| feat | Imagen Docker con nginx sin root, CSP y cabeceras de seguridad, SPA con caché correcta y servicio `frontend` en el compose | #48 |
| feat | Proyecto base (Vite 8, React 19, TS estricto, React Router 7, TanStack Query 5, Vitest, ESLint + Prettier), cliente HTTP vía gateway con renovación de sesión, registro, login, logout, ruta protegida y "Mi cuenta" | #42 |

## Pendientes

**Base**

- [x] Proyecto Vite + TypeScript, estructura `core/`, `shared/ui/` y `features/` (`frontend/CLAUDE.md`)
- [x] Elegir el router y la librería de datos (completar el ADR 0004)
- [x] Cliente HTTP vía gateway, manejo de tokens y rutas protegidas
- [x] Probar contra el stack real: registro no, pero login, mi cuenta, recarga de sesión y cierre de sesión sí, en navegador contra nginx, el gateway e identity
- [x] CSP y cabeceras de seguridad (`default-src 'self'`, `connect-src` al gateway, `frame-ancestors 'none'`, `X-Content-Type-Options`, `Referrer-Policy`) en el nginx que sirve el build
- [ ] Más adelante, evaluar con identity y gateway (ADR) pasar el refresh token a cookie `HttpOnly; SameSite=Strict`
- [ ] Actualizar en el `CLAUDE.md` raíz la decisión pendiente de librerías del frontend (zona compartida: lo hace su responsable)

**Interesados (enunciado)**

- [x] Registro y login
- [x] Catálogo con filtros (zona, tipo, operación, precio, dormitorios, características), orden y paginación
- [x] Detalle de propiedad con galería
- [x] Probar el catálogo vía gateway con propiedades reales (los filtros, por la API)
- [x] Pantalla de avisos
- [x] Favoritos
- [x] Enviar una consulta y solicitar una visita
- [x] Mis visitas (estado de las solicitudes)

**Agentes (enunciado)**

- [x] Mis propiedades: lista, publicar, pausar, reservar, marcar vendida o alquilada
- [x] Crear y editar propiedades
- [x] Galería y características
- [x] Consultas y solicitudes recibidas; programar visitas
- [x] Seguimiento de oportunidades

**Administradores**

- [x] Usuarios: lista, cambiar roles, desactivar y activar

**Riesgos conocidos**

- [x] Listar las notas de seguimiento: endpoint integrado en #124 y pantalla en #128; verificado contra el stack real.
- [x] Contacto del interesado en visitas y oportunidades: integrado en #135 y mostrado en #137.
- [ ] Un `POST /api/v1/properties` tardó más de 10 s y el gateway respondió 504, aunque el borrador se guardó. Pasó una vez, con el stack levantado hace más de una hora y sin uso. Causa sin identificar: no se repitió con el servicio ya en uso (0,3 a 0,7 s) ni después de reiniciar listing (0,6 s). La UI avisa para que no se duplique el borrador.

**Más adelante**

- [ ] Empaquetar componentes reutilizables (pospuesto: no está en el enunciado)
