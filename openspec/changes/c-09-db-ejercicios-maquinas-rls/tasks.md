# Tasks

> TDD (regla dura 8): en cada grupo, primero el test pgTAP en rojo contra Supabase local (`pnpm db:reset` + `pnpm test:db`), después la migración que lo pone en verde. Toda la migración vive en `supabase/migrations/20261205120000_ejercicios_y_maquinas.sql` (design D1 a D10).

## 1. Enums, tabla `ejercicio` y reglas de datos

- [x] 1.1 Escribir `supabase/tests/130_ejercicios_datos.test.sql` (coherencia ámbito/cadena/dueño, nombre 1–80 sin espacios en los extremos, enums, secundarios sin repetir ni con el primario, clave global única) y verificar que falla.
- [x] 1.2 Crear en la migración las extensiones `pg_trgm` y `unaccent` (esquema `extensions`), los enums `equipamiento`, `musculo` y `tipo_ejercicio` con los ids de `packages/shared`, `privado.normalizar(text)` inmutable y la tabla `ejercicio` con checks, `clave`, `duplicado_de`, `borrado_en`, trigger de `actualizado_en`, índices trigram y `(equipamiento, musculo_primario)` y unicidad de nombre normalizado por ámbito y dueño entre no borrados; verificar que 1.1 pasa.
- [x] 1.3 Confirmar que `001_rls_en_todas_las_tablas.test.sql` exige RLS en `ejercicio` y verificar que pasa.

## 2. Permisos de ejercicios por ámbito

- [x] 2.1 Escribir `supabase/tests/140_ejercicios_rls.test.sql`: ámbito y cadena no editables; lectura de globales por todos; CRUD de globales solo superadmin; del gimnasio CRUD de jefe y admin de sede, lectura de miembros y superadmin, rechazo a entrenador, socio y otra cadena; personal solo del dueño y solo con membresía activa en su cadena (la persona de dos cadenas se prueba en la búsqueda, 3.1; admin y superadmin sin acceso); sin `delete` físico; borrado lógico libera el nombre; cadena suspendida en solo lectura; pedido sin sesión rechazado. Verificar que falla.
- [x] 2.2 Agregar `enable`/`force` RLS, políticas de `select`, `insert` y `update`, y `grant` por columna (sin `ambito`, `gimnasio_id`, `usuario_id` en `update`; sin `delete`); verificar que 2.1 pasa.

## 3. Duplicado y búsqueda

- [x] 3.1 Escribir `supabase/tests/150_ejercicios_duplicar_buscar.test.sql`: duplicar un global, uno del gimnasio y uno propio (copia personal con `duplicado_de`, sufijo " (copia)" / " (copia N)"), duplicar uno invisible (inexistente), duplicar en cadena suspendida; búsqueda sin acentos ni mayúsculas, filtros de equipamiento y músculo (primario o secundario), orden por coincidencia al inicio, paginado, excluye borrados, aislamiento entre cadenas y entre personas, rechazo sin sesión. Verificar que falla.
- [x] 3.2 Implementar `public.duplicar_ejercicio(p_ejercicio, p_gimnasio)` (`security definer`, valida visibilidad, membresía activa y cadena activa) y `public.buscar_ejercicios(...)` (`security invoker`), con `grant execute` solo a `authenticated`; verificar que 3.1 pasa.

## 4. Máquinas y sus ejercicios

- [x] 4.1 Escribir `supabase/tests/160_maquinas.test.sql`: sede de la misma cadena, QR único generado y no editable, lectura por miembros y superadmin, CRUD de jefe en todas las sedes y de admin solo en las suyas, rechazo a entrenador y socio, módulo apagado rechaza escrituras, cadena suspendida en solo lectura, `maquina_ejercicio` acepta globales y del gimnasio de la misma cadena y rechaza personales, de otra cadena, borrados y repetidos. Verificar que falla.
- [x] 4.2 Crear `maquina` (FK compuesta a `sede (id, gimnasio_id)`, `codigo_qr` con `privado.nuevo_codigo_qr()`, borrado lógico) y `maquina_ejercicio` con trigger de validación del ejercicio, RLS, políticas y `grant` por columna; verificar que 4.1 pasa.

## 5. Seed, tipos y alineación con `packages/shared`

- [x] 5.1 Ampliar `supabase/seed.sql` con datos ficticios: unos 10 ejercicios globales con `clave`, 2 del gimnasio de "Cadena Norte", 2 personales de un socio (uno en cada cadena para la persona de dos cadenas), el módulo de máquinas encendido en "Cadena Norte" y una máquina con 2 ejercicios en la sede "Centro"; verificar con `pnpm db:reset` sin errores y `pnpm test:db` en verde.
- [x] 5.2 Regenerar `packages/shared/src/database.types.ts` con `pnpm db:types` y agregar un test Vitest que compare los enums `equipamiento`, `musculo` y `tipo_ejercicio` de la base con `EQUIPAMIENTOS`, `MUSCULOS` y `TIPOS_EJERCICIO`; verificar con `pnpm test` y `pnpm typecheck` en verde.

## 6. Documentación y verificación integral

- [x] 6.1 Actualizar `CHANGES.md`: "recientes" pasa de C-09 a C-14 y el bucket de media del ejercicio personal queda en C-11 (design D7 y D9); actualizar `knowledge-base/04_modelo_de_datos.md` §ejercicio con `gimnasio_id` en los personales y la columna `clave` (D2, D10). Verificar que los dos archivos lo reflejan.
- [x] 6.2 Correr `pnpm db:reset`, `pnpm test:db`, `pnpm test`, `pnpm lint` y `pnpm typecheck`, y verificar que todo pasa sin tests omitidos.

## Workflow follow-up

- Commit y PR solo con pedido explícito del usuario (regla dura 13), en la rama `change/c-09-db-ejercicios-maquinas-rls`.
- Después del merge: archivar el change, crear las specs principales y marcar `[x]` C-09 en `CHANGES.md`.
