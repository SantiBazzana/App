## Context

Ver `proposal.md`. `registrar_resultado_analisis_ia` acumula tokens y costo en la fila de `analisis_ia`; `foto_id` la borra en cascada.

`## UI Mockups`: Decision: no (no UI).

## Goals / Non-Goals

**Goals:** que el gasto registrado no baje; no retener datos personales ni de la comida.

**Non-Goals:** panel o reporte de costos; recuperar el gasto de fotos ya borradas; cambiar la cuota.

## Decisions

**D1. Acumulado `privado.gasto_ia (gimnasio_id, dia, modelo, tokens_entrada, tokens_salida, costo_usd)`**, clave `(gimnasio_id, dia, modelo)`. `dia` es `dia_cadena` del análisis. Alternativas: una fila por análisis sin FK (retiene un identificador y no agrega nada para el costo); quitar la cascada y vaciar `respuesta_json` (deja filas con `usuario_id` y obliga a tocar RLS, cuota, exportación y borrado).

**D2. Lo mantiene un trigger** `after insert or update of tokens_entrada, tokens_salida, costo_estimado_usd` sobre `analisis_ia`, que suma la diferencia entre lo nuevo y lo anterior. Sin trigger de `delete`. No depende de qué camino escriba ni de cuál borre.

**D3. Borrar la cuenta no toca el gasto** (aprobado por el usuario el 2026-12-14): el registro nunca tiene `usuario_id`, así que `borrar_datos_titular` no cambia y no va en la exportación. Alternativas: borrarlo (el gasto vuelve a quedar subestimado) o guardar la persona y anonimizarla después (más dato sin ningún uso hoy).

**D4. Foto borrada con el modelo respondiendo** (a confirmar): la fila ya no existe, el registro falla con `ANALISIS_INEXISTENTE` y el trigger no ve nada. `procesar.ts` atrapa ese error y llama a `anotar_gasto_ia(gimnasio, dia, modelo, tokens_entrada, tokens_salida, costo)`, ejecutable solo por `service_role`. Alternativa: dejarlo fuera y aceptar esa subestimación.

**D5. Acceso:** tabla en `privado` (no expuesta por la API), RLS activada y forzada, sin políticas ni grants. La cadena se referencia sin `on delete cascade`: borrar un gimnasio con gasto exige decidirlo a propósito.

**D6. Carga inicial** desde los `analisis_ia` que existan al migrar.

## Risks / Trade-offs

- [En una cadena muy chica, un día con un solo socio permite inferir quién gastó] → solo lo lee el servidor y no hay dato de la comida.
- [Las filas de un mismo día y modelo se serializan al actualizar] → con 3 análisis por socio y día es despreciable.
- [El gasto es estimado, no la factura del proveedor] → sin cambios.

## Migration Plan

`20270107120000_gasto_ia.sql`, aditiva, posterior a la `20270106` de `fix/cuota-ia-borrado-foto` pero independiente de ella. Si llega antes a una base remota, la otra necesita `supabase db push --include-all`. La migración va antes que las Edge Functions. Rollback: quitar trigger, función y tabla.
