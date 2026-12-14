## Context

Caminos que hoy borran `analisis_ia` (vía `foto_comida ... on delete cascade`): el `delete` del titular, la limpieza `limpiar-media-huerfana` (fotos sin comida de más de 24 h) y `borrar_datos_titular`. La cuota cuenta esas mismas filas (`estado <> 'error'`, `dia_cadena` = hoy).

## Goals / Non-Goals

**Goals:** que lo consumido siga contando tras cualquier borrado; conservar el borrado de fotos tal como lo pide la spec; no tocar clientes.

**Non-Goals:** cambiar el tope; conservar el costo (`costo_estimado_usd`, tokens) de análisis borrados, que hoy también se pierde y conviene resolver aparte.

## Decisions

### D1. Registro de consumo separado
`privado.consumo_ia(analisis_id uuid primary key, usuario_id uuid, gimnasio_id uuid, dia_cadena date)`, sin FK al análisis ni a la foto, con índice `(usuario_id, gimnasio_id, dia_cadena)`. No guarda nada de la comida. RLS activada, sin políticas ni grants: solo la usan funciones `security definer`.

Un trigger `after insert or update of estado, dia_cadena` sobre `analisis_ia` la mantiene: si el estado es `error` quita la fila; si no, la inserta o actualiza el día. No hay trigger de `delete`: ese es el arreglo. La migración la carga con los análisis vigentes existentes (los ya borrados no se pueden recuperar).

`reservar_analisis_ia` (bajo el mismo lock) y `mi_cuota_ia` cuentan sobre `consumo_ia`.

Alternativas descartadas:
- `foto_id` con `on delete set null`: deja en la base el JSON con los alimentos de una foto borrada, contra la spec y la privacidad.
- Borrado lógico o quitar el `grant delete`: cambia el contrato de C-27, obliga a tocar clientes y el archivo seguiría borrándose aparte.
- Contador por día: devolver el lugar ante `error` exige saber qué análisis sumó; una fila por análisis es idempotente.

### D2. Retención
Al insertar, el trigger borra las filas de esa persona y cadena con más de un día de antigüedad. La tabla queda en pocas filas por socio, sin tarea de pg_cron.

### D3. Borrado de cuenta (aprobado el 2026-12-14)
`borrar_datos_titular` borra también `consumo_ia` de esa persona y cadena. Quien borre todos sus datos y vuelva a ser invitado recupera la cuota del día, a costa de perder todo su historial. La alternativa (conservar las filas hasta que se purguen) cierra ese resquicio, pero deja datos después de un pedido de supresión.

Elegido: borrarlas.

### D4. Análisis en curso borrado
Si se borra la foto con el análisis `pendiente` o `reintentando`, el lugar queda consumido aunque luego hubiera fallado: la llamada al modelo pudo hacerse.

## Risks / Trade-offs

- [El registro se desincroniza de `analisis_ia`] → solo lo escribe el trigger; el pgTAP cubre alta, error y borrado.
- [Migración fuera de orden respecto de C-29] → numerarla después (`20270106120000`); ver Impact en la propuesta.

## Migration Plan

Migración aditiva. Para volver atrás: redefinir las tres funciones como estaban y quitar el trigger y la tabla.

## UI Mockups

Decision: no (no UI)
