## Why

La cuota diaria de análisis de IA (3 por socio, cadena y día) se calcula contando filas de `analisis_ia`. El titular puede borrar sus fotos (`grant delete` + política `foto_comida_delete`) y el borrado se lleva los análisis en cascada, así que cada borrado devuelve un lugar: registrar, analizar, borrar y repetir da análisis ilimitados, con costo real para la plataforma. La limpieza diaria de fotos sin comida también devuelve lugares del día en curso. Reproducido en `supabase/tests/598_cuota_ia_borrado.test.sql` (fallan las aserciones 3, 5 y 7).

## What Changes

- El consumo de cuota se anota en un registro propio del servidor, que no se borra junto con la foto ni con el análisis.
- `reservar_analisis_ia` y `mi_cuota_ia` cuentan contra ese registro.
- Un análisis que termina en `error` sigue devolviendo su lugar.
- El borrado de fotos (del titular y de la limpieza) y el borrado de cuenta no cambian para el cliente.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `fotos-de-comida-con-ia`: el requisito "Cuota diaria de análisis" pasa a exigir que borrar una foto no devuelva lugares.

## Impact

- Una migración nueva (`20270106120000`): tabla `privado.consumo_ia`, trigger en `analisis_ia`, redefinición de `reservar_analisis_ia`, `mi_cuota_ia` y `borrar_datos_titular`.
- Sin cambios en la app, el panel, las Edge Functions ni `database.types.ts`.
- Governance CRÍTICA (cuota/costo y RLS): no se escribe la migración sin aprobación del usuario.
- C-29 no toca las funciones redefinidas y su migración `20270105120000` va antes que esta.
