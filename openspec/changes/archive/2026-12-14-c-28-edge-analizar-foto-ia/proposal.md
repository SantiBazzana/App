## Why

C-27 dejó lista la base de las fotos de comida (tablas, bucket privado, cuota diaria y registro de costo), pero todavía nada analiza una foto: falta la Edge Function que llama al modelo de visión y devuelve una lista de alimentos confiable (DD-08). Además, el precio que el dueño piensa cobrar con IA (1,5 a 1,75 USD por socio contra 0,75 sin IA) depende de cuánto cuesta y cuánto acierta cada modelo, y eso sigue abierto (PA-05): hay que medirlo con platos argentinos reales antes de elegir proveedor.

## What Changes

- Edge Function `analizar-foto` (POST, sesión del socio, `{ foto_id }`): reserva el análisis con `reservar_analisis_ia` (consentimiento, IA de la cadena y cuota, ya resueltos en C-27), descarga la foto del bucket privado con la clave de servicio, verifica que sea JPEG de lado mayor ≤ 1024 px, llama al modelo de visión con un prompt y un esquema JSON, valida la respuesta con Zod y, si es inválida, reintenta una vez con un prompt de corrección (RN-IA-03).
- Cruce con la base propia (RN-IA-04): cada alimento detectado se busca en los alimentos globales y personales del socio; con coincidencia se usan los valores de la base por 100 g, sin coincidencia quedan los del modelo marcados como estimación.
- Preguntas por lo invisible (RN-IA-06): toda respuesta trae las preguntas fijas por aceite o manteca, salsas o aderezos y azúcar en bebidas.
- Cola de reintentos (RN-IA-09): si el modelo falla o no responde, el análisis queda `reintentando` con hora del próximo intento; pg_cron llama cada minuto a `reintentar-analisis-ia`, que reprocesa con backoff hasta 3 intentos y, al terminar (bien o mal), crea una notificación que sale por push sin datos de la comida.
- Proveedor intercambiable detrás de `VISION_PROVIDER` y `VISION_MODEL` (Anthropic, Google, OpenAI y un proveedor `simulado` para local y CI); las claves van solo en variables de entorno del servidor. El costo de cada intento se calcula con una tabla de precios versionada y se guarda en `analisis_ia`.
- Benchmark de PA-05: script reproducible que corre 50 platos argentinos pesados contra los modelos candidatos con el mismo prompt y esquema, y mide error de kcal y macros, JSON válido, latencia, tokens y costo por foto. Su informe decide el proveedor por defecto y cierra PA-05 y SU-12.
- Migración: columnas de cola en `analisis_ia`, RPC de servidor para cruzar alimentos y reclamar reintentos, `registrar_resultado_analisis_ia` con hora del próximo intento, tipo de notificación `analisis_ia` y tarea de pg_cron.

## Capabilities

### New Capabilities
- `analisis-de-comida-con-ia`: cómo se analiza una foto de comida: validación de la imagen, llamada al modelo con esquema, corrección de JSON inválido, cruce con la base, preguntas por lo invisible, foto sin comida, cola de reintentos y proveedor configurable.

### Modified Capabilities
- `notificaciones-push`: nueva notificación de análisis de comida terminado (listo o fallido), sin datos de alimentación.

## Impact

- `supabase/functions/analizar-foto/`, `supabase/functions/reintentar-analisis-ia/`, `supabase/functions/_compartido/vision/` (adaptadores de proveedor).
- `packages/shared/src/ia-fotos/`: esquema de la respuesta del modelo, prompts, preguntas fijas, cálculo de valores desde la base, tabla de precios y costo, backoff, orquestación del análisis con dependencias inyectadas.
- `supabase/migrations/` (nueva migración), `supabase/tests/` (pgTAP), `supabase/functions/_tests/` (integración).
- `tools/benchmark-vision.ts`, `packages/shared/src/ia-fotos/benchmark.ts` y `docs/benchmark-vision/` (manifiesto, README e informe); las fotos del benchmark quedan fuera del repo. `sharp` como devDependency de la raíz para comprimir las fotos del benchmark.
- Variables de entorno de las Edge Functions: `VISION_PROVIDER`, `VISION_MODEL`, `VISION_API_KEY` (solo servidor; ya listadas en `knowledge-base/08_arquitectura_propuesta.md`). El benchmark usa `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` y `OPENAI_API_KEY` solo en la sesión de quien lo corre.
- KB: cerrar PA-05 y validar SU-12 con el resultado del benchmark.
- Sin UI: la pantalla de resultado y la vista previa "Usar esta foto" / "Sacar otra" son de C-29.
