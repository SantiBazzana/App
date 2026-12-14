## Why

Cuando una comida se borra (porque se queda sin ítems o porque se marca `borrado_en`), su foto queda vinculada a ella. `fotos_comida_huerfanas` solo lista fotos con `registro_id` nulo, así que ese archivo, su fila y sus análisis no se borran nunca, y el socio tampoco los ve en la app. Es dato sensible retenido sin uso. Reproducido en `supabase/tests/606_fotos_comida_borrada.test.sql`.

## What Changes

- La limpieza diaria pasa a borrar también las fotos de comidas borradas, con su archivo y sus análisis, una vez pasadas 24 horas desde el borrado.
- Las fotos ya afectadas salen en la primera corrida posterior a la migración, sin carga de datos aparte.
- Las fotos de comidas vigentes, la cuota (`privado.consumo_ia`) y el gasto (`privado.gasto_ia`) no cambian.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `fotos-de-comida-con-ia`: las fotos de comidas borradas también se eliminan en la limpieza diaria.

## Impact

- Una migración nueva que reemplaza `public.fotos_comida_huerfanas` (misma firma y mismos permisos). Sin tablas ni columnas nuevas.
- `supabase/functions/limpiar-media-huerfana` (solo el comentario), sus tests y `knowledge-base/08_arquitectura_propuesta.md`.
- No toca `apps/mobile` ni `database.types.ts`.
