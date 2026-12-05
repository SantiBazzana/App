# Tasks

> TDD (regla dura 8): en cada grupo, primero el test (pgTAP contra Supabase local o Vitest) en rojo, después el código que lo pone en verde. La migración vive en `supabase/migrations/20261213120000_nutricion.sql` (design D1 a D8). Governance CRÍTICO: nada de esto se escribe hasta que el usuario apruebe la propuesta y responda las preguntas del design.

## 1. Dominio compartido

- [x] 1.1 Sumar a `packages/shared/src/dominio/enums.ts` (con sus etiquetas en `etiquetas.es-AR.ts`) los enums `AMBITOS_ALIMENTO`, `FUENTES_ALIMENTO`, `CATEGORIAS_ALIMENTO`, `TIPOS_DIA`, `ORIGENES_META` y `ORIGENES_ITEM_COMIDA`, con sus tests de Vitest primero.

## 2. Tablas y reglas de datos

- [x] 2.1 Escribir `supabase/tests/310_nutricion_datos.test.sql` (D1, D2, D3, D6, D7, D8) y verificar que falla.
- [x] 2.2 Crear en la migración los enums, las 9 tablas, índices (trigram, código de barras, `(fuente, fuente_ref)`), triggers de `actualizado_en`, de validación, del snapshot y de los totales de la receta. Verificar que 2.1 pasa y que `001_rls_en_todas_las_tablas` exige RLS en las tablas nuevas.
- [x] 2.3 Regenerar `packages/shared/src/database.types.ts` y sumar a `enums-db.test.ts` la comparación de los enums nuevos (y de `momento_comida` y `objetivo_nutricional` con los del dominio). Verificar `pnpm typecheck`.

## 3. Permisos

- [x] 3.1 Escribir `supabase/tests/320_nutricion_permisos.test.sql` (D4) y verificar que falla: titular, otro socio, otra cadena, socio de dos cadenas, entrenador con `compartir_entrenador`, admin de sede, jefe, superadmin, profesional, anónimo; catálogo global; retiro y nuevo otorgamiento del consentimiento; cadena suspendida; socio dado de baja; alimento y receta ajenos; cambio de titular o cadena.
- [x] 3.2 Crear `privado.puede_ver_nutricion` y `privado.puede_escribir_nutricion`, las políticas y los grants por columna. Verificar en verde.

## 4. Metas y menores

- [x] 4.1 Escribir `supabase/tests/330_metas_nutricionales.test.sql` (D5) y verificar que falla.
- [x] 4.2 Crear el trigger de bloqueo del déficit y la restricción de `origen = 'profesional'`. Verificar en verde.

## 5. Seed, KB y verificación

- [x] 5.1 Sumar al seed los alimentos globales genéricos con porciones (D9) y verificar que `npx supabase db reset` corre limpio.
- [x] 5.2 Actualizar `knowledge-base/04_modelo_de_datos.md` (§Nutrición: `gimnasio_id`, `objetivo` como columna, carga rápida como ítem, momento con nombre propio, totales de receta, categorías) según las respuestas del usuario.
- [x] 5.3 Correr todos los pgTAP (`npx supabase test db`) y `pnpm.cmd turbo run lint typecheck test`. Las 8 fallas conocidas de `040_entrenador` y `120_consentimientos` por datos sobrantes no cuentan como regresión.
  - Resultado (2026-12-05): pgTAP 36 archivos y 822 aserciones en verde tras `db reset` (sin las 8 fallas conocidas). Turbo: 11 de 12 tareas en verde; `mobile#test` tuvo timeouts de 5 s en suites distintas en cada corrida (`offline`, `rutinas`, después `navegacion` y `canje`), que pasan solas y juntas. C-20 no toca `apps/mobile`: es carga de la máquina, no regresión.
