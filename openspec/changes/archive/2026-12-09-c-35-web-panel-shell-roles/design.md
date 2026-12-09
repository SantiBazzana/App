## Context

- El panel web (`apps/web`, Next 16 con `cacheComponents`) hoy tiene el ingreso (C-05), la sección del superadmin en `(plataforma)/plataforma` (C-08) y un `/panel` provisorio que dice "El panel llega pronto".
- La sesión vive en cookies (`@supabase/ssr`). `proxy.ts` renueva la sesión, manda a `/login?siguiente=…` lo que no es público y responde 403 real en `/plataforma` a quien no es superadmin.
- Los roles son por membresía (`usuario × cadena × rol`, DD-10/DD-12): `jefe_admin` alcanza toda la cadena; `admin_sede` y `entrenador`, sus sedes (`membresia_sede` con origen `asignada`). Una persona puede tener varios roles y ser staff de más de una cadena (SU-01).
- RLS ya resuelve lo que cada uno lee: `gimnasio` y `sede` las ve cualquier miembro activo de la cadena; `membresia` la propia, la de su alcance (jefe o admin) y la del superadmin; `personas_de_mi_alcance(gimnasio)` y `socios_visibles_entrenador(gimnasio)` devuelven el alcance de cada rol.
- La marca blanca está en `gimnasio` (`nombre_app`, `logo_path` en el bucket público `marcas`, `color_acento`), y `aplicarMarca` (`@app/ui-tokens`) arma los tokens `--brand-*` con contraste.

## Goals / Non-Goals

**Goals**
- Un marco del panel por cadena con guardas por rol en el proxy, en el layout y en cada página o Server Action, que los changes C-36 a C-44 reusan sin tocar el control de acceso.
- Navegación por rol desde un único mapa de secciones.
- Cadena activa elegible cuando la persona es staff de más de una.
- La marca de la cadena aplicada al panel.
- Un Inicio útil según el rol y los componentes base (tabla, formulario, vacío, insignias).

**Non-Goals**
- Las secciones en sí (socios, equipo, sedes, rutinas, biblioteca, desafíos, métricas, avisos, marca): C-36 a C-43.
- Editar la marca: C-37.
- Cambios de base: no hay migraciones ni políticas nuevas.
- Rediseñar `(plataforma)`: queda como está; solo comparte la pantalla 403.

## Decisions

### D1. Rutas: `/panel` es la entrada y `/panel/[cadena]` el panel

```
app/(panel)/panel/page.tsx                 entrada
app/(panel)/panel/acciones.ts              cerrarSesion, elegirCadena
app/(panel)/panel/[cadena]/layout.tsx      marco: guarda, marca, barra y navegación
app/(panel)/panel/[cadena]/page.tsx        Inicio
app/(panel)/panel/panel.css                estilos del panel (solo tokens)
```

- `[cadena]` es el `slug` de `gimnasio`: legible, estable, y la URL dice en qué cadena estás. Así, "admin de otra cadena" es abrir otra URL, y la guarda es la misma en todos lados.
- La entrada `/panel` decide a dónde ir:
  - sin membresías de staff y superadmin → `/plataforma`;
  - sin membresías de staff → pantalla "Sin acceso al panel" (si es socio, le dice que use la app de su gimnasio);
  - una cadena → `/panel/<slug>`;
  - varias → la de la cookie `panel_cadena` si sigue siendo válida; si no, el selector de cadenas.
- `/panel` sigue siendo el destino por defecto después de ingresar (`DESTINO_POR_DEFECTO`), así que el login no cambia.
- *Alternativa descartada*: cadena solo en una cookie (`/panel/socios`). Hace invisibles los enlaces entre cadenas, complica el 403 y mezcla pestañas abiertas en cadenas distintas.

### D2. Quién entra al panel de una cadena

Entra quien tiene en esa cadena al menos una membresía **activa** con rol `jefe_admin`, `admin_sede` o `entrenador`, y la cadena **existe y es visible por RLS**. `socio` y `profesional` no entran. El superadmin sin membresía de staff tampoco: tiene `/plataforma` (y ve un enlace a ella en la barra si además es staff).

- Una cadena `suspendida` o `baja` no da 403: el marco muestra "Cadena suspendida" con el texto para hablar con la plataforma, sin navegación (la base ya rechaza las escrituras con `gimnasio_activo`). El aviso vive en `/panel/<slug>/suspendida`: el layout siempre renderiza a sus hijos (con `cacheComponents`, un layout que no los renderiza rompe la validación de navegación instantánea de Next) y `exigirSeccion` lleva ahí a cualquier página de una cadena suspendida.
- Una cadena que no existe y una ajena responden igual (403), para no revelar qué slugs existen.

### D3. Guardas en tres capas

1. **Proxy**: si la ruta es `/panel/<slug>/…`, hace una sola consulta con el cliente del usuario: `gimnasio` por `slug` con sus `membresia` activas de staff del usuario. Sin fila → `rewrite` con estado 403, como ya hace con `/plataforma`. Va en el proxy porque dentro de `Suspense` el estado HTTP ya salió como 200.
2. **Layout de la cadena**: `cargarContextoDelPanel(slug)` vuelve a leer todo (rol, sedes, marca, tema) y llama a `forbidden()` si no hay acceso. Es la fuente de datos del marco y de las páginas (memorizada por pedido con `cache` de React).
3. **Cada página y Server Action**: `exigirSeccion(contexto, "socios")` devuelve el contexto o tira `forbidden()` (página) / devuelve `{ ok: false, codigo: "SIN_PERMISO" }` (acción). En C-35 lo usa Inicio y se prueba con todas las secciones.

La base sigue siendo la que protege (RN-PV-05): estas guardas solo evitan mostrar pantallas que van a fallar.

### D4. Mapa de secciones por rol (`lib/panel/secciones.ts`)

Un solo objeto, puro y testeado, define cada sección: id, ruta relativa, ícono, roles que la ven y si ya está disponible.

| Sección | jefe_admin | admin_sede | entrenador | Change |
|---|---|---|---|---|
| Inicio | ✓ | ✓ | ✓ | C-35 |
| Socios | ✓ | ✓ | ✓ (los que le comparten) | C-36 / C-40 |
| Equipo (admins y entrenadores) | ✓ | ✓ | — | C-36 |
| Sedes | ✓ | ✓ (solo editar las suyas) | — | C-36 |
| Rutinas y plantillas | ✓ | ✓ | ✓ | C-39 |
| Biblioteca y máquinas | ✓ | ✓ | — | C-38 |
| Desafíos | ✓ | ✓ | — | C-41 |
| Métricas | ✓ | ✓ | — | C-42 |
| Avisos | ✓ | ✓ | ✓ (a los que le comparten, PA-14) | C-43 |
| Marca | ✓ | — | — | C-37 |

- Con varios roles en la misma cadena, se ve la **unión** (por ejemplo, admin de sede y entrenador).
- `rolPrincipal(roles)` (jefe > admin de sede > entrenador) decide la etiqueta que se muestra y el Inicio.
- Las secciones no disponibles se listan con la insignia "Pronto", sin enlace, para que la demo muestre el alcance del panel. Su ruta da 404 hasta que el change correspondiente la crea.

### D5. Cadena activa (SU-01)

- El selector está en la barra superior solo si la persona es staff de 2 cadenas o más. Lista nombre y rol en cada una.
- Elegir una es un `Link` a `/panel/<slug>`; el layout guarda la cadena en la cookie `panel_cadena` (httpOnly, `sameSite=lax`, 1 año) con una Server Action llamada desde un componente cliente al montar, porque un Server Component no puede escribir cookies.
- La cookie solo sirve para elegir a dónde va `/panel`; nunca da acceso (se valida contra las membresías).

### D6. Marca y tema

- El layout lee `gimnasio.nombre`, `nombre_app`, `color_acento` y `logo_path`, y `perfil.tema`.
- Aplica `aplicarMarca(tokensDelTema, color_acento, tema)` y escribe los cinco `--brand-*` como `style` del contenedor del panel, más `data-theme="light"` si el tema es claro. Sin color, quedan los tokens de la plataforma.
- El logo (URL pública de `marcas`) va en la barra; sin logo, un cuadrado con la inicial de la cadena sobre el acento. El nombre que se muestra es `nombre_app` o, si falta, `nombre`.
- La marca de la plataforma (logo provisorio) queda solo en el ingreso y en `/panel` (entrada).

### D7. Inicio según el rol

- Encabezado: "Hola, {nombre}", el rol principal y las sedes ("Toda la cadena" para el jefe).
- Jefe y admin de sede: tres números de su alcance con `personas_de_mi_alcance` y `sede`: sedes activas, socios activos y staff (admins + entrenadores).
- Entrenador: socios que le comparten su progreso (`socios_visibles_entrenador`) y sus sedes.
- Debajo, "Lo que viene en el panel" con las secciones de su rol marcadas "Pronto", como estado vacío.
- **Nunca** datos de alimentación (RN-GI-04): ninguna de esas lecturas los trae.

### D8. Componentes base (`componentes/panel/`)

- `Tabla`: encabezados, filas, celda de acciones; a menos de 768 px cada fila se vuelve una tarjeta con etiqueta y valor (`data-etiqueta`).
- `Campo`: etiqueta, ayuda y error, con `aria-invalid` y `aria-describedby`.
- `EstadoVacio`: ícono, título, texto y acción opcional.
- `Insignia`: ok, aviso, error, info y neutra.
- Se muestran en Inicio y en el mockup; C-36 en adelante los usa. Todos con tokens del design system y textos desde `i18n/es-AR.ts`.

### D9. Responsive

- Escritorio (≥ 1024 px): barra superior, navegación lateral de 248 px y contenido de hasta `--content-max`.
- Teléfono: barra con la marca y un botón "Menú" que abre la navegación en un panel (`<dialog>`), para no tener una fila horizontal con diez secciones.

### D10. Tests

- **Vitest (unidad)**: `secciones.ts` (qué ve cada combinación de roles, rol principal), `entrada.ts` (a dónde va `/panel` en cada caso), `rutas.ts` (`slugDePanel`), marca (tokens con y sin color, tema claro).
- **Vitest (integración, Supabase local)**: `cargarContextoDelPanel` con las cuentas del seed: jefe de Norte, admin de Centro, entrenadora de Centro, jefa de Sur en Norte (sin acceso), socio (sin acceso), superadmin (sin acceso al panel de la cadena), cadena suspendida, y una persona staff en dos cadenas para la entrada y el selector. Inicio sin datos de alimentación.
- **Playwright** (`e2e/pruebas/panel-acceso.spec.ts`, proyecto aparte que levanta `next start` del panel): sin sesión → `/login?siguiente=…`; admin de Centro → su Inicio; jefa de Sur en `/panel/<norte>` → 403; socio → "Sin acceso al panel".
- **pgTAP**: no hace falta, no hay cambios en la base.

## Risks / Trade-offs

- **Consulta extra en el proxy para cada `/panel/<slug>`** → una sola lectura indexada (`gimnasio.slug` es único y `membresia_activa_usuario_idx`). Si pesa, se puede pasar a los claims del JWT (ya hay `custom_access_token_hook`).
- **Secciones "Pronto" visibles en la demo** → transmiten el alcance, pero pueden confundir. Se apaga con un solo campo del mapa si el usuario prefiere ocultarlas.
- **Slug en la URL** → si en el futuro se puede cambiar el slug, se rompen los enlaces guardados. Hoy no se puede editar (C-08 lo fija al crear la cadena).
- **Mover `/panel` dentro de `(panel)`** → los enlaces existentes a `/panel` (403, plataforma, login) siguen funcionando porque la URL no cambia.

## Migration Plan

Sin migraciones. Se despliega con el panel; si hay que volver atrás, se revierte el commit y `/panel` vuelve al provisorio.

## Open Questions

- Resuelta (2026-12-09): las secciones futuras se muestran con "Pronto"; el usuario aprobó el mockup así.

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-09; política `system-and-mockups`; pantallas nuevas en el panel web)
- Mockups: `openspec/changes/c-35-web-panel-shell-roles/mockups/`
- Plan (proposal, design y specs): approved (2026-12-09, by user)
- Approval: approved (2026-12-09, by user)
- Preview: rendered (2026-12-09, `mockups/previews/`: 10 pantallas a 1440 × 900 y 390 × 844, más Inicio en claro y una cadena sin color; sin scroll horizontal)
- Visual verify: passed (2026-12-09, `mockups/verify/`: Inicio de admin, jefe y entrenadora, selector, cambio de cadena, menú del teléfono, sin acceso, 403 y suspendida a 1440 × 900 y 390 × 844, más Inicio en claro; datos reales de Supabase local, sin scroll horizontal. Diferencias menores: el selector muestra solo el rol, sin la sede; la consola de desarrollo muestra el aviso de Next "Could not validate `instant`" en el 403, igual que el 403 existente de `/plataforma` (C-08), solo en desarrollo.)
