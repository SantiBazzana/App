## Why

El Jefe de Administradores, los administradores de sede y los entrenadores ya pueden ingresar al panel web, pero en `/panel` solo ven "El panel llega pronto". Sin un marco del panel con guardas por rol no se puede construir ninguna pantalla del gimnasio (C-36 a C-44), y es lo primero que va a ver Level Gym en la demo.

## What Changes

- Grupo de rutas `apps/web/src/app/(panel)/` con el panel del gimnasio en `/panel/[cadena]/…` (la cadena por su `slug`). `/panel` pasa a ser la **entrada**: lleva a la única cadena de la persona, a la última que usó o al selector, y explica qué hacer a quien no es staff de ninguna cadena (al superadmin lo manda a `/plataforma`).
- **Guardas en tres capas**, según la matriz RBAC de `knowledge-base/03`:
  - el proxy responde 403 real a `/panel/<cadena>` si la persona no es staff activo (jefe, admin de sede o entrenador) de esa cadena, igual que con `/plataforma`;
  - el layout de la cadena vuelve a verificarlo y muestra la página 403 (`forbidden()`);
  - cada página y cada Server Action del panel pide su sección con `exigirSeccion(…)`; la base sigue siendo la última palabra (RLS).
- **Navegación por rol**: un solo mapa de secciones (Inicio, Socios, Equipo, Sedes, Rutinas, Biblioteca y máquinas, Desafíos, Métricas, Avisos, Marca) que dice qué rol ve cada una. En este change solo existe **Inicio**; el resto aparece con la marca "Pronto" y sin enlace, y cada change siguiente lo enciende.
- **Selector de cadena activa** (SU-01) en la barra superior, solo si la persona es staff de más de una cadena. Recuerda la última en una cookie.
- **Marca del gimnasio** en el panel: logo, nombre y color de acento de la cadena aplicados a los tokens `--brand-*` con `aplicarMarca` de `@app/ui-tokens`, en el tema de la persona (oscuro por defecto).
- **Inicio** según el rol: saludo, rol y sedes; para el jefe y el admin de sede, cuántas sedes y personas tiene a cargo; para el entrenador, cuántos socios le comparten su progreso. Sin ningún dato de alimentación (RN-GI-04).
- **Componentes base del panel** con los tokens del design system: tabla (que en el teléfono pasa a tarjetas), campos de formulario con error, estado vacío, insignias y pantallas de cadena suspendida y sin acceso.
- Se reemplaza la pantalla provisoria "El panel llega pronto".

## Capabilities

### New Capabilities

- `panel-del-gimnasio`: entrada al panel, acceso por rol y por cadena, cadena activa, navegación por rol, marca de la cadena en el panel, inicio según el rol y estados de la cadena (suspendida, sin acceso).

### Modified Capabilities

(ninguna: `acceso-a-la-cuenta` ya exige sesión en `/panel` y vuelve a la ruta pedida; `plataforma-superadmin` no cambia)

## Impact

- **Web** (`apps/web`): `app/(panel)/panel/…` (entrada, layout de la cadena, Inicio), `proxy.ts` y `lib/rutas.ts` (403 de la cadena), `lib/panel/` (contexto, secciones por rol, marca), `componentes/panel/`, `i18n/es-AR.ts` y estilos con tokens. Se borra `app/panel/page.tsx` provisorio y se mueve `cerrarSesion`.
- **Base de datos**: sin migraciones. Se usan las políticas actuales de `gimnasio`, `sede`, `membresia` y `membresia_sede`, y las RPC `personas_de_mi_alcance` y `socios_visibles_entrenador`.
- **Tests**: Vitest (secciones por rol, entrada, marca), integración contra Supabase local (contexto del panel por rol, admin de otra cadena) y Playwright para las redirecciones y el 403 del panel.
- **Desbloquea** C-36 a C-42: cada uno agrega su sección al mapa y sus páginas debajo de `/panel/[cadena]/`.
- **Governance**: ALTO (control de acceso). No toca la base ni las políticas.
