# Tasks

Criterio de aceptación visual: los mockups aprobados de `mockups/` (ver `design.md` → UI Mockups). No empezar el grupo 3 sin `Approval: approved`.

## 1. Base de datos

- [x] 1.1 Escribir en rojo `supabase/tests/500_panel_rutinas.test.sql` con los casos de design D9. Verifica: `pnpm test:db` falla solo en ese archivo.
- [x] 1.2 Escribir `supabase/migrations/20261227120000_panel_rutinas.sql` con:
  - `guardar_rutina_panel`;
  - `asignar_rutina`;
  - `borrar_rutina_panel`;
  - `asignaciones_de_mi_alcance` (D1, D3);
  - sus `revoke` y `grant`.
  - Verifica: `pnpm test:db` en verde sobre una base recién reseteada.
- [x] 1.3 Sumar las RPC nuevas a la matriz de acceso de C-26 si enumera RPC. Verifica: la matriz en verde. (La matriz enumera tablas, no RPC, y C-39 no crea tablas: no hizo falta cambiarla. `440_matriz_acceso` sigue en verde.)
- [x] 1.4 Regenerar `packages/shared/src/database.types.ts`. Verifica: `pnpm typecheck` en verde.

## 2. Servidor web

- [x] 2.1 `lib/panel/rutinas.ts`:
  - la función pura `accionesDeRutina` (D5), con su Vitest por rol y tipo;
  - listados de plantillas por origen, rutinas del entrenador, asignaciones propias y de la cadena;
  - guardar, duplicar (D8), asignar, desactivar y borrar.
  - Verifica: Vitest unitario y de integración contra la base local en verde.
- [x] 2.2 Acciones del servidor de la sección con el envoltorio de `accion.ts`, validación Zod con `rutinaSchema` y traducción de códigos de error (D6). Verifica: el test de guardas devuelve `SIN_PERMISO` para el entrenador que guarda una plantilla del gimnasio y para el admin que asigna.
- [x] 2.3 Textos en `i18n/es-AR.ts` (`panel.rutinas`), con voseo y sin textos hardcodeados. Verifica: `pnpm typecheck` y el test de claves de i18n en verde.

## 3. Interfaz del panel

- [x] 3.1 `rutinas/page.tsx` con las pestañas por rol y las tarjetas de rutina (D4, D5). Mockups 1 y 2.
- [x] 3.2 `rutinas/[id]/page.tsx`, el detalle con las acciones según `accionesDeRutina` y la confirmación de borrado. Mockups 3 y 9.
- [x] 3.3 `EditorRutina` con:
  - el selector de ejercicios;
  - el orden;
  - las superseries;
  - los objetivos por tipo;
  - el peso en la unidad del perfil;
  - el aviso de cambios sin guardar;
  - el aviso de rutina asignada (D7).
  - Con su Vitest de conversión. Mockups 4 y 5.
- [x] 3.4 `rutinas/[id]/asignar/page.tsx`: elegir varios socios entre los del alcance del entrenador, con el error de todo o nada que nombra al socio. Mockup 6.
- [x] 3.5 "Mis asignaciones", con desactivar y confirmar, y `rutinas/asignaciones/page.tsx` de solo lectura con sus filtros. Mockups 7 y 8.
- [x] 3.6 Pasar `rutinas` a disponible en `secciones.ts`, con su test. Estilos en `panel.css`, solo con tokens. Verifica: las capturas a 1440 × 900 y 390 × 844 coinciden con los mockups.
  - Revisado en el navegador el 2026-12-11 (1440 × 900 y 390 × 844, base local): listado, detalle, editor con error y selector, asignar con el error de todo o nada, mis asignaciones, borrar, y las vistas del Jefe. Sin errores de consola ni desborde horizontal. Las capturas de verificación formales van en el grupo 4.

## 4. Integración

- [x] 4.1 e2e de Playwright: la entrenadora del seed crea una plantilla y la asigna a dos socios; un socio la ve con `rutinas_app`; el admin la ve en Asignaciones; la entrenadora desactiva una. Verifica: `pnpm e2e` en verde.
  - `e2e/panel/panel-rutinas.spec.ts` (la socia lo comprueba con `rutinas_de_la_app`, el nombre real de la RPC de C-13). Los socios otorgan y retiran su consentimiento con su propia cuenta: no necesita la clave de servicio.
- [x] 4.2 Verificación visual contra los mockups aprobados (capturas en `mockups/verify/`) y revisión de la consola y de los pedidos fallidos. Verifica: `Visual verify: passed` en `design.md`.
  - Capturas en `mockups/verify/`; resultado en `design.md` (UI Mockups).

## Workflow follow-up

- Marcar C-39 `[x]` en `CHANGES.md` con el PR.
- Archivar con `openspec archive`, que crea la spec `rutinas-en-el-panel` y actualiza `rutinas-y-plantillas` y `panel-del-gimnasio`.
