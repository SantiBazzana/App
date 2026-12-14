## Why

El costo de cada análisis (`costo_estimado_usd`, tokens y modelo) vive solo en `analisis_ia`, que se borra en cascada con su `foto_comida`. Lo borran el titular, la limpieza diaria y `borrar_datos_titular`, así que el gasto de IA que registra la plataforma queda por debajo del real. Reproducido en `supabase/tests/599_costo_ia.test.sql`.

## What Changes

- El gasto de IA se acumula en un registro propio, por cadena, día y modelo, que no depende de la foto ni del análisis.
- Ese registro no guarda persona, foto, análisis ni datos de la comida: borrar la cuenta no lo modifica.
- También se registra el gasto de un intento cuya foto se borró mientras el modelo respondía.
- Solo el servidor accede. No hay pantallas ni reportes nuevos.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `fotos-de-comida-con-ia`: el gasto de IA se conserva aunque se borren las fotos.

## Impact

- Una migración nueva (tabla en `privado`, trigger, una función solo para `service_role`).
- `supabase/functions/_compartido/vision/procesar.ts`, `database.types.ts`, pgTAP y `knowledge-base/04_modelo_de_datos.md`.
- No redefine `borrar_datos_titular` ni funciones de cuota: no choca con `fix/cuota-ia-borrado-foto`.
