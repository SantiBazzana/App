# Tasks

> TDD (regla dura 8): en cada grupo, primero el test (pgTAP contra Supabase local o Vitest) en rojo, después el código que lo pone en verde. La migración vive en `supabase/migrations/20261209120000_entrenamientos.sql` (design D1 a D11). Decisiones del usuario (2026-12-02): D6 opción 1, `mayor_duracion` sí, peso corporal desde el teléfono sí, D9 aceptar lo entrenado antes de la suspensión.

## 1. Dominio compartido

- [x] 1.1 Escribir los tests de Vitest y después implementar en `packages/shared`:
  - el enum `TIPOS_RECORD` (D7) y su comparación con la base en el test de enums existente;
  - `entrenamientoSyncSchema` (D3): forma del pedido, límites, campos por tipo de ejercicio y RPE/RIR excluyentes;
  - `recordsDeSerie`, para que los récords también tengan casos de paridad con la copia en SQL.

  Verificar en verde.
- [x] 1.2 Crear `packages/shared/src/entrenamiento/casos-paridad.json` (D6) con casos de kilos efectivos, volumen, Epley y récords por tipo de ejercicio. Escribir el test de Vitest que lo recorre contra `packages/shared` y el script que genera `supabase/tests/225_paridad_calculos.test.sql`, más un test que falla si el archivo generado quedó viejo.

## 2. Tablas y reglas de datos

- [x] 2.1 Escribir `supabase/tests/220_entrenamientos_datos.test.sql` (D1, D2). Verificar que falla. Cubre checks de cada tabla, campos por tipo, RPE y RIR, completada con hora, límites, el índice de sesión en curso (D8) y `gimnasio.suspendida_en` que se completa al suspender y se vacía al reactivar (D9).
- [x] 2.2 Crear en la migración los enums `tipo_serie` y `tipo_record`, las tablas, índices, triggers, `privado.campos_de_tipo` y la columna `gimnasio.suspendida_en` con su trigger y check. Sumar el test de Vitest que compara `campos_de_tipo` con `CAMPOS_POR_TIPO_EJERCICIO`. Verificar que 2.1 pasa y que `001_rls_en_todas_las_tablas` exige RLS en las tablas nuevas.

## 3. Cálculos y récords

- [x] 3.1 Generar `225_paridad_calculos` (1.2) y verificar que falla. Crear las funciones SQL de kilos efectivos, volumen de serie y Epley (D6). Verificar en verde.
- [x] 3.2 Escribir `supabase/tests/250_records.test.sql` (D7) y verificar que falla: récords por tipo de ejercicio, calentamiento excluido, más de 12 repeticiones, empate, recálculo al borrar o corregir. Implementar `privado.recalcular_records`. Verificar en verde.

## 4. Sincronización

- [x] 4.1 Escribir `supabase/tests/230_sync_entrenamiento.test.sql` (D3, D4, D8, D9) y verificar que falla: crear, reintento idempotente, versión mayor, versión menor que suma series, serie borrada que no revive, ejercicios que se quitan, borrado, entrenamiento ajeno, sesión en curso, ejercicio no permitido, datos inválidos, cadena suspendida con entrenamiento anterior y posterior a la suspensión, cadena reactivada, cadena dada de baja, anónimo. Implementar `public.sync_entrenamiento`. Verificar en verde.

## 5. Permisos, comentarios, fotos y recientes

- [x] 5.1 Escribir `supabase/tests/240_entrenamientos_permisos.test.sql` (D5) y verificar que falla: socio, entrenador con y sin consentimiento, visibilidad o sede común, otra cadena, admin, jefe, superadmin, anónimo, escritura directa, comentarios y ejercicio personal compartido. Implementar las políticas, los permisos de comentario y la política de `ejercicio` para el ejercicio personal compartido. Verificar en verde.
- [x] 5.2 Escribir `260_fotos_entreno` y `270_ejercicios_recientes` (D10, D11) y verificar que fallan. Crear el bucket con sus políticas y `public.ejercicios_recientes`. Verificar en verde.

## 6. Seed, tipos y verificación

- [x] 6.1 Sumar al seed los entrenamientos de ejemplo (D12), regenerar `database.types.ts` con `pnpm db:types` y correr `pnpm db:reset`.
- [x] 6.2 Correr `pnpm test`, `pnpm test:db`, `pnpm lint` y `pnpm typecheck`, todo en verde.
- [x] 6.3 Anotar la excepción de D6 en `CLAUDE.md` y `AGENTS.md` junto a la regla dura 6.

## Workflow follow-up

- Commit en `change/c-14-db-entrenamiento-sync-rpc`, PR, merge y archivo, con el Purpose escrito en la spec nueva.
