> Acceptance: mockups aprobados en `mockups/` (capturas en `mockups/previews/`). Cada pantalla implementada se compara con su mockup en la verificación (D10, sección 7).

## 1. Dominio del panel (puro, TDD)

- [x] 1.1 `lib/panel/secciones.ts`: mapa de secciones (D4), `seccionesVisibles(roles)`, `rolPrincipal(roles)` y `puedeVer(roles, seccion)`. Verifica: `secciones.test.ts` cubre jefe, admin de sede, entrenador, admin+entrenador y lista vacía.
- [x] 1.2 `lib/panel/entrada.ts`: `destinoDeEntrada({ cadenas, cookie, esSuperadmin })` (D1). Verifica: `entrada.test.ts` con una cadena, varias con y sin cookie, cookie vencida, sin staff, socio y superadmin.
- [x] 1.3 `lib/rutas.ts`: `slugDePanel(ruta)` para `/panel/<slug>/…` (null en `/panel`). Verifica: casos nuevos en `rutas.test.ts`.
- [x] 1.4 `lib/panel/marca.ts`: `estiloDeMarca(color, tema)` con `aplicarMarca` → variables `--brand-*`; sin color, `{}`; `inicial(nombre)`. Verifica: `marca.test.ts` (oscuro, claro, sin color, color inválido).

## 2. Contexto y guardas (integración contra Supabase local)

- [x] 2.1 `lib/panel/contexto.ts`: `cadenasDelStaff(supabase)` y `cargarContextoDelPanel(supabase, slug)` → `{ acceso: "ok", cadena, roles, sedes, marca, tema, persona } | { acceso: "prohibido" } | { acceso: "suspendida", marca }`. Verifica: `contexto.integracion.test.ts` con jefe Norte, admin Centro, entrenadora Centro, jefa Sur en Norte, socio, superadmin, membresía en baja, slug inexistente y cadena suspendida.
- [x] 2.2 `exigirSeccion(contexto, seccion)` para páginas (`forbidden()`) y `permisoDeAccion(…)` para Server Actions (`SIN_PERMISO`). Verifica: test de unidad con el mapa completo de secciones y roles.
- [x] 2.3 `lib/panel/inicio.ts`: `resumenDeInicio(supabase, contexto)` con `personas_de_mi_alcance`, `sede` y `socios_visibles_entrenador`. Verifica: integración — admin de Centro no cuenta Norte; entrenadora cuenta solo socios con consentimiento; el resultado no tiene claves de nutrición.
- [x] 2.4 `proxy.ts`: 403 real en `/panel/<slug>` sin membresía de staff (D3). Verifica: test de integración de la consulta del proxy (`tieneAccesoAlPanel`) y el e2e de la sección 6.

## 3. Rutas y marco del panel

- [x] 3.1 Mover el panel a `app/(panel)/panel/`: entrada (`page.tsx`), `acciones.ts` (`cerrarSesion`, `recordarCadena`), selector de cadenas y "Sin acceso al panel"; borrar el `/panel` provisorio y sus textos. Verifica: `pnpm --filter web typecheck` y el e2e de la sección 6.
- [x] 3.2 `app/(panel)/panel/[cadena]/layout.tsx`: guarda (`forbidden()`), marca y tema en el contenedor, barra superior (marca, selector de cadena, persona, cerrar sesión, enlace a plataforma si es superadmin), navegación lateral y menú del teléfono (`<dialog>`); pantalla "Cadena suspendida". Verifica: render en el navegador contra el mockup.
- [x] 3.3 `app/(panel)/panel/[cadena]/page.tsx`: Inicio según el rol (D7) con `exigirSeccion(…, "inicio")`. Verifica: render con admin, jefe y entrenadora.
- [x] 3.4 Textos en `i18n/es-AR.ts` (voseo, sin texto en el JSX) y `panel.css` solo con tokens. Verifica: `pnpm --filter web lint` y búsqueda de colores hex en `panel.css` sin resultados.

## 4. Componentes base

- [x] 4.1 `componentes/panel/`: `Tabla` (tarjetas en el teléfono), `Campo`, `EstadoVacio`, `Insignia`, `NavegacionPanel`, `SelectorCadena`, `MenuMovil`. Verifica: usados en Inicio y comparados con el mockup a 390 y 1440 px, sin scroll horizontal. `Tabla` y `Campo` quedan exportados para las secciones de C-36 en adelante; Inicio no los usa.

## 5. Datos de prueba

- [x] 5.1 Si hace falta para la demo y los tests, sumar al seed una persona ficticia staff de dos cadenas (entrenadora en Norte y admin de sede en Sur) y el color y nombre de app de "Cadena Norte". Verifica: `pnpm db:reset` y `pnpm test:db` en verde (la matriz de C-26 no cambia). Resuelto sin tocar el seed: el test de integración y el e2e crean a la persona de dos cadenas (y la cadena suspendida) con la service role local y la borran al terminar.

## 6. Pruebas de punta a punta

- [x] 6.1 `e2e/panel/panel-acceso.spec.ts` (config `e2e/playwright.panel.config.ts`, servidor de desarrollo en `localhost`): sin sesión → login con `siguiente`; admin de Centro → Inicio; jefa de Sur en Norte → 403; socio → "Sin acceso al panel"; persona de dos cadenas → selector y cambio de cadena. Verifica: `pnpm --filter @app/e2e test:e2e:panel` en verde (8/8; el caso de dos cadenas necesita `SUPABASE_SERVICE_ROLE_KEY` local).

## 7. Verificación

- [x] 7.1 `pnpm turbo run lint typecheck test build` y `pnpm test:db` en verde; integración web en verde.
- [x] 7.2 Verificación visual contra el mockup aprobado: Inicio de jefe, admin y entrenadora, selector, sin acceso, 403 y suspendida, a 390 × 844 y 1440 × 900, con capturas en `mockups/verify/`, sin errores de consola. Registrar `Visual verify` en `design.md`.

## Workflow follow-up

- `openspec archive c-35-web-panel-shell-roles` y marcar C-35 `[x]` en `CHANGES.md`.
- Commit y PR solo cuando el usuario lo pida (`feat(c-35): …`, sin `Co-Authored-By`).
