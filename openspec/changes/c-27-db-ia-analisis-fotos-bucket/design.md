# Design

## Context

- Nutrición (C-20, `20261213120000_nutricion.sql`) ya define `registro_comida`, `item_registro_comida` (con `origen = 'ia'` y `confianza_ia`) y los helpers `privado.puede_ver_nutricion` / `puede_escribir_nutricion`: titular, socio de la cadena, consentimiento `registro_nutricional` vigente y, para escribir, cadena activa. Ninguna política le da filas de nutrición al personal ni al superadmin.
- Consentimientos (C-06): `privado.tiene_consentimiento(usuario, gimnasio, tipo)` por cadena; el enum ya tiene `fotos_ia`.
- C-44 (`20270102120000_plataforma_ui.sql`): `gimnasio.ia_habilitada` (por defecto `false`) y `ANALISIS_IA_POR_SOCIO_DIA = 3` en `packages/shared/src/plataforma/esquemas.ts`. `limite_ia_diario` ya no existe y el plan no interviene.
- Buckets parecidos: `fotos-entreno` (C-14, carpeta del dueño) y `ejercicios-media` (C-11, limpieza de huérfanas con `limpiar-media-huerfana`). Datos del titular (C-25): `exportar_datos_titular`, `resumen_borrado_titular`, `borrar_datos_titular` y las Edge Functions `exportar-mis-datos` y `borrar-mi-cuenta`; el test `400_datos_del_titular` exige cubrir toda tabla con datos de una persona.
- Matriz de acceso (C-26): `440_matriz_acceso` y `445_matriz_storage` fallan si aparece una tabla o un bucket sin declarar.

## Goals / Non-Goals

**Goals**: base y Storage listos para que C-28 analice y C-29/C-30 muestren; cuota de 3 por día imposible de saltear desde el teléfono; costo por análisis guardado para PA-05; nada visible para el gimnasio ni la plataforma.

**Non-Goals**: llamar al modelo, cruzar con la base de alimentos, la cola de reintentos y el push (C-28); pantallas (C-29, C-30); reportes de costo para el superadmin; cobro (C-48).

## Decisions

**Aprobado por el usuario el 2026-12-14**: todas las decisiones con la opción recomendada (D2, D3, D5, D6, D7 y el registro del costo). Las marcas "(a confirmar)" quedan como referencia de qué se consultó.

### D1 — Tablas

`foto_comida`:
- `id uuid` (lo puede generar el teléfono), `usuario_id` (default `auth.uid()`), `gimnasio_id`, `registro_id uuid null references registro_comida on delete set null` con índice único parcial (una foto por comida, ERD 1–0..1), `storage_path text not null unique`, `tomada_en timestamptz`, `creado_en`.
- Check: `storage_path = usuario_id || '/' || gimnasio_id || '/' || id || '.jpg'`. La ruta se deduce de la fila; nadie la elige.
- `usuario_id`, `gimnasio_id` y `storage_path` no se cambian (trigger, igual que en nutrición). El titular solo puede cambiar `registro_id` (grant por columna) y solo a una comida suya, de la misma cadena y no borrada (trigger).

`analisis_ia`:
- `id`, `foto_id references foto_comida on delete cascade`, `usuario_id`, `gimnasio_id` (copiados de la foto: sirven a la cuota y a la RLS sin join), `estado public.estado_analisis_ia` (`pendiente | reintentando | ok | error`), `modelo text`, `respuesta_json jsonb`, `intentos smallint check (0..3)`, `tokens_entrada int`, `tokens_salida int`, `costo_estimado_usd numeric(10,6) check (>= 0)`, `error_codigo text`, `dia_cadena date not null` (día local de la cadena al crearse, D3), `creado_en`, `actualizado_en`.
- Índice `(usuario_id, gimnasio_id, dia_cadena)` para la cuota.
- Escribe solo el servidor (service role, por RPC); ningún grant de escritura a `authenticated`.

### D2 — Qué cuenta para la cuota **(a confirmar)**

Recomendado: cuenta cada análisis reservado del día con estado distinto de `error`. Los reintentos son el mismo análisis (suben `intentos`, no crean filas) y no consumen cuota; si el análisis termina en `error` (falla del proveedor o JSON inválido dos veces) se devuelve el lugar. "No detectamos alimentos" es un `ok` con lista vacía y sí cuenta.

Alternativas: (b) contar todo, también los errores (más simple, pero el socio paga por nuestra falla); (c) contar solo los `ok`.

### D3 — Día y alcance de la cuota **(a confirmar)**

Recomendado: el día es el de la cadena (`gimnasio.zona_horaria`), calculado en el servidor al reservar y guardado en `dia_cadena`; el teléfono no lo puede adelantar. La cuota es por cadena: una persona socia de dos cadenas tiene 3 en cada una (cada cadena paga su IA).

Alternativa: día según la zona horaria que informa el teléfono (como `fecha_local` del diario), que es falsificable.

### D4 — Reserva atómica

`public.reservar_analisis_ia(p_usuario uuid, p_foto uuid) returns analisis_ia`, `security definer`, solo `service_role` (la llama C-28 después de verificar la sesión). En una transacción:
1. `pg_advisory_xact_lock` por (usuario, cadena) para que dos pedidos simultáneos no pasen el tope.
2. La foto existe y es del usuario; el socio es miembro activo, la cadena está activa, `ia_habilitada` y los dos consentimientos vigentes; si no, error con código (`IA_DESHABILITADA`, `SIN_CONSENTIMIENTO`, `FOTO_AJENA`, `CADENA_INACTIVA`).
3. Si la foto ya tiene un análisis no fallido, lo devuelve (idempotente: no consume dos veces).
4. Si los análisis que cuentan del `dia_cadena` llegan a 3, error `CUOTA_AGOTADA`.
5. Inserta `pendiente` con `intentos = 0`.

`public.registrar_resultado_analisis_ia(p_analisis, p_estado, p_modelo, p_respuesta, p_tokens_entrada, p_tokens_salida, p_costo_usd, p_error)`, solo `service_role`: suma un intento, valida transiciones (`pendiente|reintentando → reintentando|ok|error`; `ok` y `error` son finales; más de 3 intentos se rechaza) y acumula tokens y costo de todos los intentos.

`public.mi_cuota_ia(p_gimnasio uuid) returns table (habilitada boolean, tope int, usados int, restantes int)` para la app. Es `security definer` acotada a `auth.uid()` (el socio no lee las columnas del día ni del usuario) y devuelve `habilitada = false` y `restantes = 0` si la cadena no tiene IA o falta un consentimiento.

El tope vive en SQL como `privado.analisis_ia_por_socio_dia()` (devuelve 3). Un test de Vitest en `packages/shared` lee esa función de la migración y la compara con `ANALISIS_IA_POR_SOCIO_DIA`: si alguien cambia uno solo, falla (misma idea que la paridad de C-14).

### D5 — Quién ve y escribe **(a confirmar el punto de ver)**

| Acción | Condición |
|---|---|
| Registrar foto (`insert foto_comida`) y subir el archivo | Titular, socio activo, cadena activa, `ia_habilitada`, `registro_nutricional` y `fotos_ia` vigentes |
| Reservar análisis | Lo anterior + cuota (D4) |
| Ver sus fotos y análisis (filas y archivo) | Recomendado: titular, socio, con `registro_nutricional` vigente. Sin exigir `fotos_ia` ni `ia_habilitada`: retirar `fotos_ia` o que la cadena apague la IA frena análisis nuevos pero no esconde las fotos de comidas ya guardadas |
| Vincular la foto a una comida | Titular con `puede_escribir_nutricion` |
| Borrar sus fotos (fila y archivo) | Titular con `registro_nutricional` vigente (como el resto de la nutrición), aunque falten `fotos_ia` o la IA. Sin él, solo "Borrar mi cuenta" (C-25), que las borra con todo lo demás |
| Entrenador, admin de sede, Jefe, superadmin, anónimo | Nada (ni filas ni archivos) |

Alternativa para "ver": exigir también `fotos_ia` (retirarlo oculta las fotos hasta volver a otorgarlo).

Del análisis, el socio lee `id, foto_id, estado, respuesta_json, intentos, error_codigo, creado_en, actualizado_en` (grant por columna). **No ve `modelo`, tokens ni costo (a confirmar)**: son datos del negocio, no del socio.

### D6 — Bucket `fotos-comida` y URLs firmadas **(a confirmar)**

- Privado, `image/jpeg`, 2 MB (una foto de 1024 px a JPEG 0,7 pesa unos 150–300 KB, RN-IA-02).
- Ruta `<usuario_id>/<gimnasio_id>/<foto_id>.jpg`. Políticas sobre `storage.objects`:
  - insert: existe una `foto_comida` propia con ese `storage_path` y se cumplen las condiciones de subir (D5). Primero se registra la fila, después se sube. Por pedido del usuario (2026-12-14), la app (C-29) muestra antes una vista previa con "Usar esta foto" / "Sacar otra": solo una foto elegida llega a registrarse, subirse y reservar análisis, así que una foto descartada no deja nada en la base ni consume cuota.
  - select: dueño de la carpeta con permiso de ver (D5).
  - delete: dueño de la carpeta, siempre.
  - sin update: la foto no se reemplaza.
- URLs firmadas: recomendado, la app y las Edge Functions las piden con `URL_FIRMADA_FOTO_COMIDA_SEGUNDOS = 600` (constante en `packages/shared`). Storage no deja limitar desde la base el vencimiento que pide un cliente con permiso de lectura; el límite se garantiza por código y revisión, como en `fotos-entreno` y `ejercicios-media`. Una URL ya emitida sigue sirviendo hasta vencer (como máximo 10 minutos después de un retiro de consentimiento).
- Alternativa: sin política de lectura para el socio; solo una Edge Function nueva firma URLs, con el vencimiento forzado. Más estricto, pero agrega una función y una llamada extra en la galería.
- La exportación de datos firma las fotos de comida a 10 minutos (no a 15 como las de entrenamiento).

### D7 — Fotos huérfanas **(a confirmar)**

Recomendado en este change: `public.fotos_comida_huerfanas(p_gracia interval default '24 hours')` (solo `service_role`) devuelve las fotos sin `registro_id` con más de 24 h; `limpiar-media-huerfana` borra el archivo y después la fila (los análisis se van en cascada). Así una foto que el socio sacó y no confirmó (RN-IA-05) no queda guardada para siempre.

Alternativa: dejar la limpieza para C-29, cuando exista el flujo de confirmación.

### D8 — Datos del titular

- `exportar_datos_titular` suma `fotos_comida` y `analisis_ia` (todas las columnas: son datos del titular). `exportar-mis-datos` agrega `fotosComida` con URLs firmadas a 10 minutos.
- `resumen_borrado_titular` suma `fotosComida` (rutas) y `tieneDatos` considera `foto_comida`. `borrar-mi-cuenta` borra esos archivos antes de llamar a `borrar_datos_titular`, que borra `foto_comida` (y en cascada `analisis_ia`) antes que `registro_comida`.
- `400_datos_del_titular` verifica la cobertura de las tablas nuevas.

### D9 — Tests (TDD, contra Supabase local)

- pgTAP `590_fotos_comida_datos` (estructura, checks, ruta deducida, inmutables, vínculo a comida), `592_fotos_comida_permisos` (acceso cruzado entre cadenas y roles, retiro de consentimiento, IA apagada, cadena suspendida, el personal no ve nada), `594_cuota_ia` (tope, día de la cadena, idempotencia, errores que no cuentan, reintentos, transiciones), `596_fotos_comida_storage` (subir sin fila, carpeta ajena, sin update, borrar siempre).
- Integración de Storage en `supabase/functions/_tests` (Vitest): URL firmada vencida devuelve error; tras retirar `registro_nutricional` no se puede firmar; borrado de la cuenta y limpieza de huérfanas borran los archivos.
- Se actualizan `440_matriz_acceso`, `445_matriz_storage` y `400_datos_del_titular`.

## Risks / Trade-offs

- **Límite de 10 minutos no forzado por Storage** (D6): mitigado con la constante compartida y tests; la alternativa (b) lo cierra a costa de más infraestructura.
- **Advisory lock por socio**: serializa solo los pedidos de una misma persona y cadena; costo despreciable.
- **Costo estimado**: lo calcula C-28 con la tabla de precios del proveedor; si el precio cambia, los valores viejos quedan con el precio de ese momento (es lo que se quiere para auditar).
- **Un error que no cuenta para la cuota** (D2) puede dejar que alguien fuerce errores; el costo de un error es una fracción de centavo y C-28 limita los reintentos a 3.

## Migration Plan

Una migración nueva (`2027…_fotos_comida_ia.sql`), aditiva: tablas, tipo, bucket, políticas, funciones y reemplazo de las tres funciones de datos del titular. Sin datos para migrar. Rollback: nueva migración que elimine lo agregado (el bucket se vacía antes).

## UI Mockups

- Decision: no (no UI), 2026-12-14. Change de base y Storage; las pantallas son C-29 y C-30.

## Open Questions

- PA-05 (proveedor y modelo) sigue abierta; la base no depende de ella (`modelo` es texto libre).
