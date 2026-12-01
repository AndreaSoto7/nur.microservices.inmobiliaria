# Convenciones del frontend

Cómo debe verse y comportarse la UI. Cualquier pantalla nueva sigue estas reglas. Los tokens viven en `frontend/src/index.css`; la arquitectura (Smart y Dumb, carpetas, sesión) está en [`frontend/CLAUDE.md`](../frontend/CLAUDE.md).

**La dirección visual sale del mockup del enunciado:** cabecera azul marino, buscador como acción principal, botón naranja y precio destacado en la tarjeta.

## Regla principal

**Usa siempre un token, nunca un valor suelto.** Si `index.css` no tiene lo que necesitas, agrega el token y su fila aquí, y comprueba el contraste.

```css
/* Bien */
padding: var(--space-4);
color: var(--color-muted);

/* Mal */
padding: 13px;
color: #666;
```

## Paleta

El contraste está medido contra el fondo indicado, según WCAG 2.1 AA: 4.5:1 para texto y 3:1 para bordes de controles. La parte pública sigue el template de Figma "Free Real Estate Website Template - Rent & Buy" (rojo, Poppins, portada con buscador en tarjeta, pie oscuro) y los paneles el de TailAdmin (menú lateral, tarjetas con borde fino).

### Neutros

| Token                  | Valor     | Uso                                           | Contraste                           |
| ---------------------- | --------- | --------------------------------------------- | ----------------------------------- |
| `--color-bg`           | `#f7f7f8` | Fondo de la página y de los paneles           | —                                   |
| `--color-surface`      | `#ffffff` | Tarjetas y controles                          | —                                   |
| `--color-text`         | `#1c1c1e` | Texto principal                               | 17.01 sobre surface, 15.89 sobre bg |
| `--color-text-2`       | `#3a3a3c` | Texto de apoyo (zona, datos de la tarjeta)    | 11.35 sobre surface                 |
| `--color-muted`        | `#636366` | Texto secundario                              | 5.99 sobre surface, 5.59 sobre bg   |
| `--color-border`       | `#e5e5ea` | Bordes de tarjetas y separadores (decorativo) | —                                   |
| `--color-field-border` | `#8e8e93` | Borde de inputs, selects y chips              | 3.26 sobre surface                  |
| `--color-skeleton`     | `#ededf0` | Bloques de carga (decorativo)                 | —                                   |

### Marca

| Token                                            | Valor                 | Uso                                                  | Contraste                         |
| ------------------------------------------------ | --------------------- | ---------------------------------------------------- | --------------------------------- |
| `--color-brand`                                  | `#cc0001`             | Acción principal, precios, pestaña activa, marcador  | 5.89 con blanco                   |
| `--color-brand-hover` / `--color-brand-active`   | `#b80001` / `#a30001` | Hover y clic sobre el rojo                           | 6.91 / 8.21 con blanco            |
| `--color-brand-tint`                             | `#fae6e6`             | Ítem activo del panel, campana activa, sin foto      | 4.91 con brand                    |
| `--color-brand-soft` / `--color-brand-soft-hover` | `#efb0b0` / `#f7d9d9` | Botón secundario del buscador, pestañas, tarjetas del pie | 9.32 con texto               |
| `--color-on-brand`                               | `#ffffff`             | Texto sobre marca o acento                           | —                                 |
| `--color-accent` / `--color-accent-hover`        | `#cc0001` / `#b80001` | Acción principal (mismo rojo que la marca)           | 5.89 / 6.91 con blanco            |
| `--color-link`                                   | `#b80001`             | Enlaces                                              | 6.91 sobre surface, 6.46 sobre bg |
| `--color-zone`                                   | `#b80001`             | Nombre de la zona                                    | 6.91 sobre surface                |
| `--color-tag` / `--color-tag-bg`                 | `#4b32c3` / `#eeebfb` | Etiqueta "Casa en venta" e insignia de cerrada       | 8.26 con blanco, 7.04 sobre tag-bg |

### Paneles y pie de página

| Token                                                | Valor                 | Uso                               | Contraste |
| ---------------------------------------------------- | --------------------- | --------------------------------- | --------- |
| `--color-nav-text` / `--color-hover`                 | `#3a3a3c` / `#f2f2f4` | Menú lateral y su hover           | 10.15     |
| `--color-badge-neutral` / `--color-badge-neutral-bg` | `#3a3a3c` / `#f2f2f4` | Insignia neutra del panel         | 10.15     |
| `--color-badge-success` / `--color-badge-success-bg` | `#027a48` / `#ecfdf3` | Insignia de éxito del panel       | 5.13      |
| `--color-badge-warning` / `--color-badge-warning-bg` | `#b54708` / `#fffaeb` | Insignia de aviso del panel       | 5.20      |
| `--color-footer` / `--color-on-footer-muted`         | `#1c1c1e` / `#a1a1a6` | Pie de página oscuro y sus textos | 6.61      |

### Estados

| Token                                    | Valor                 | Uso                 | Contraste |
| ---------------------------------------- | --------------------- | ------------------- | --------- |
| `--color-warning` / `--color-warning-bg` | `#8a5a00` / `#fbf3e0` | Propiedad reservada | 5.36      |
| `--color-error` / `--color-error-bg`     | `#b42318` / `#fef3f2` | Errores             | 6.05      |
| `--color-success` / `--color-success-bg` | `#1b6e3c` / `#e6f4ea` | Publicada, guardado | 5.53      |

**El rojo de acción es escaso a propósito:** como máximo una acción principal en cada zona de la pantalla (Buscar, Ingresar, Crear cuenta). El resto usa `button--secondary`.

Solo hay tema claro: `color-scheme: light`.

## Tipografía

- **Fuente:** Poppins (la del template de Figma), empaquetada con `@fontsource/poppins`. No se cargan fuentes externas: la CSP las bloquea.
- **Un solo `h1` por página,** sin saltar niveles.
- **Precios:** `font-variant-numeric: tabular-nums`.

| Token        | Tamaño             | Uso                              |
| ------------ | ------------------ | -------------------------------- |
| `--text-sm`  | 14 px              | Labels, chips y texto secundario |
| `--text-md`  | 16 px              | Texto normal e inputs            |
| `--text-lg`  | 18 px              | Marca y título de estado vacío   |
| `--text-xl`  | 22 px              | `h2` y precios                   |
| `--text-2xl` | 28 px              | `h1`                             |
| `--text-3xl` | 28 a 40 px, fluido | Solo el `h1` del hero            |

## Espacio y forma

- **Espacio:** múltiplos de 4 px, de `--space-1` (4 px) a `--space-10` (40 px).
- **Radios:** `--radius-sm` (4 px), `--radius-md` (8 px, botones e inputs), `--radius-lg` (12 px, tarjetas y fotos), `--radius-pill` (chips y badges).
- **Sombra:** solo `--shadow-raised`, al pasar sobre una tarjeta clicable.
- **Sin degradados.**
- **Altura de controles:** `--control-height` (44 px), para que se puedan tocar en un celular.

## Layout

| Clase           | Ancho máximo | Para                    |
| --------------- | ------------ | ----------------------- |
| `.page`         | 960 px       | Por defecto             |
| `.page--wide`   | 1120 px      | Catálogo y detalle      |
| `.page--medium` | 720 px       | Editores largos         |
| `.page--narrow` | 440 px       | Formularios y mi cuenta |

- **Toda pantalla va dentro de un `.page`,** que ya trae el margen lateral.
- **Mobile first en la cabeza:** revisa cada pantalla a 320, 768, 1024 y 1440 px. Nada puede desbordar en horizontal.
- **Cortes actuales:** 900 px (filtros a dos columnas), 760 px (detalle a una columna) y 420 px (filtros a una columna).

## Componentes

Antes de crear uno, revisa `shared/ui/`: `Button`, `TextField`, `SelectField`, `TextAreaField`, `FilterSelect`, `StatusBadge`, `RowListSkeleton`, `EmptyState`, `ErrorMessage`, `LoadingState`, `Pagination` e iconos en `icons.tsx`.

- **Botones:** `<Button>` real, nunca un `div` con `onClick`. Variantes `primary` y `secondary`.
- **Tarjeta de propiedad:** en este orden, foto, precio, título, tipo y zona, y datos. El precio es lo primero que se lee.
- **Filtros:** los tres que más se usan quedan a la vista, y el resto en "Más filtros". Esa sección se abre sola si tiene algo aplicado.
- **Orden:** va junto a los resultados y aplica al momento, porque no cambia qué propiedades se buscan.
- **Listas de gestión:** filas `.row-list` y `.row-card`, no tablas: una tabla no entra a 320 px. Los botones de cada fila son `button--secondary`, y su `aria-label` nombra el elemento.
- **Acciones irreversibles:** piden confirmar en la misma fila (`.confirm-bar`), sin ventanas emergentes.
- **Iconos:** SVG en línea desde `icons.tsx`, con `aria-hidden`. Si un icono es lo único que tiene un botón, ese botón necesita `aria-label`.
- **Texto:** en español, directo y real. Nunca prometas algo que la app todavía no hace, ni pongas botones que no funcionan.

## Estados de una pantalla

Toda pantalla con datos cubre los cuatro:

| Estado        | Cómo se muestra                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Cargando**  | Listas: esqueleto con la forma final (`PropertyGridSkeleton`, `RowListSkeleton`). Lo demás: `LoadingState`.             |
| **Vacío**     | `EmptyState`, que explica por qué y qué hacer. Distingue "no hay nada publicado" de "tus filtros no dieron resultados". |
| **Error**     | `ErrorMessage` con el `title` o `detail` del problem+json, y "Reintentar" si tiene sentido.                             |
| **Con datos** | La pantalla normal.                                                                                                     |

Si el `EmptyState` es todo el contenido de la página, usa `titleAs="h1"`.

## Accesibilidad (WCAG 2.1 AA)

- Cada input tiene su `label`, y cada imagen su `alt`. Si la imagen es decorativa, `alt=""`.
- Todo se puede usar con teclado, y el foco se ve (`:focus-visible` global). No lo quites.
- **El color nunca es la única señal:** un filtro activo muestra además su tilde, y "Reservada" lo dice con texto.
- Las animaciones respetan `prefers-reduced-motion`.
- Comprueba cada pantalla nueva con axe.

## Lo que impone la seguridad

La CSP de `frontend/nginx/security-headers.inc.template` bloquea:

- **Estilos en línea:** nada de `style={{ ... }}` en JSX. Todo va en clases.
- **Fuentes, scripts y hojas de estilo externas,** como Google Fonts o un CDN.
- **Imágenes de otros dominios:** solo propias, `data:` o del gateway.

Si de verdad hace falta una excepción, ajusta la CSP en el mismo PR. Estos fallos no aparecen en `npm run dev`, que no tiene CSP: pruébalos en el contenedor.

## Antes de abrir un PR

- [ ] Solo usa tokens, sin valores sueltos ni estilos en línea.
- [ ] Cubre cargando, vacío, error y con datos.
- [ ] No desborda a 320 px, y se ve bien a 768 y 1440 px.
- [ ] Funciona con teclado y axe no marca nada.
- [ ] `npm run test`, `npm run lint` y `npm run build` pasan.
- [ ] Probado en el contenedor si tocaste imágenes, fuentes o estilos externos.
