# Tasks

> Governance ALTO: diseño aprobado por el usuario el 2026-12-14 (pregunta 1 → b, el resto con la opción recomendada). TDD: cada grupo empieza por sus tests en rojo, contra Supabase local real para la base y las funciones.

## 1. `packages/shared/src/ia-fotos` (tests primero)

- [x] 1.1 Tests en rojo: esquema de la respuesta del modelo (válida, sin gramos, confianza fuera de rango, `hay_comida: false`), `resultadoAnalisisIaSchema`, preguntas fijas siempre presentes y destacadas según `ocultos_probables`, valores desde la base por 100 g (redondeo), costo con `PRECIOS_VISION` y modelo desconocido, backoff (1 min y 5 min), lectura de ancho y alto de un JPEG y rechazo de no JPEG o > 1024 px.
- [x] 1.2 Implementar esquemas, prompts (sistema y corrección), `PREGUNTAS_OCULTOS`, `valoresDesdeBase`, `PRECIOS_VISION` con fecha de verificación, `costoPedidoUsd`, `BACKOFF_ANALISIS_IA`, `dimensionesJpeg`.
- [x] 1.3 Tests en rojo de la orquestación `analizarFoto(deps)` con dependencias falsas: caso feliz, JSON inválido corregido, JSON inválido dos veces, timeout → `reintentando` con próxima hora, 3.er fallo → `REINTENTOS_AGOTADOS`, 4xx del proveedor → `PROVEEDOR_RECHAZO`, foto sin comida, imagen grande, tokens y costo sumados de los dos pedidos.
- [x] 1.4 Implementar `analizarFoto` y exportar todo desde `index.ts`.
- [x] 1.5 Agregar `analisis_ia` a `TIPOS_NOTIFICACION` y los textos de su push en `notificaciones` (con test: sin datos de comida), para que la app no rompa al leer el tipo nuevo.

## 2. Base de datos (pgTAP primero)

- [x] 2.1 `supabase db reset` y tests en rojo: `600_analisis_ia_cruce.test.sql` (global, personal propio, personal ajeno, borrado, umbral, desempate por global verificado), `602_analisis_ia_cola.test.sql` (`registrar_resultado_analisis_ia` con `p_proximo_intento_en`, obligatorio solo en `reintentando`; reclamo de vencidos con `skip locked` y de reclamados viejos; notificación `analisis_ia` solo con más de un intento; permisos solo `service_role`); actualizar `440_matriz_acceso` y `400_datos_del_titular` si cambian columnas o tablas.
- [x] 2.2 Migración `20270104120000_analisis_ia_cola.sql`: columnas `proximo_intento_en` y `reclamado_en` con índice parcial, recreación de `registrar_resultado_analisis_ia`, `cruzar_alimentos_ia`, `reclamar_analisis_ia_pendientes`, valor `analisis_ia` en `tipo_notificacion` con columna `analisis_id` y check, `privado.pedir_reintentos_ia()` y `cron.schedule` cada minuto.
- [x] 2.3 Regenerar `packages/shared/src/database.types.ts`; todos los pgTAP en verde.

## 3. Edge Functions

- [x] 3.1 Adaptadores en `supabase/functions/_compartido/vision/`: `anthropic`, `google`, `openai` (fetch directo, timeout 30 s, mapeo de 429/5xx/red a error reintentable) y `simulado` (solo con `SUPABASE_URL` local). Tests de mapeo de respuestas con `fetch` falso.
- [x] 3.2 Tests de integración en rojo (`supabase/functions/_tests/analizar-foto.test.ts`, proveedor `simulado`): caso feliz con cruce, pedido repetido sin llamar al modelo, sin sesión, foto ajena, cuota agotada (4.º pedido → 429), imagen > 1024 px, sin configuración → 503, foto sin comida, timeout → 202 y la cola lo termina `ok` con notificación, tres fallos → `error` con notificación, consentimiento retirado durante la espera.
- [x] 3.3 `supabase/functions/analizar-foto/index.ts` y `deno.json`.
- [x] 3.4 `supabase/functions/reintentar-analisis-ia/index.ts` (clave de Vault en el encabezado) y `deno.json`.
- [x] 3.5 `supabase stop` y `start` (módulo nuevo de `packages/shared`), `pnpm test:funciones` en verde.

## 4. Benchmark (PA-05)

- [x] 4.1 `tools/benchmark-vision.ts` (lógica en `packages/shared/src/ia-fotos/benchmark.ts`): lector del manifiesto, compresión igual a la app (≤ 1024 px, JPEG 0,7), corrida por modelo con los adaptadores y prompts reales, métricas (error de kcal medio y p90, error de proteínas, JSON válido al primer pedido y tras corrección, latencia p50/p95, tokens y costo por foto) e informe en Markdown. Tests de las métricas con datos ficticios.
- [x] 4.2 `docs/benchmark-vision/manifiesto.csv` (columnas con `origen` `nutrition5k|propio`; las 10 filas de los platos argentinos de D11 sin pesos todavía) y `README.md` con cómo sacar, pesar y cargar los platos y la cita CC BY 4.0 de Nutrition5k.
- [x] 4.3 Script que baja solo las fotos cenitales y los pesos de los 40 platos elegidos de Nutrition5k a `BENCHMARK_FOTOS_DIR` y completa sus filas del manifiesto; métricas por origen y regla de 1,5 veces de D11, con tests.
- [x] 4.4 ~~Correr el benchmark~~ → pasa al change C-28b `benchmark-vision-pa05` (decisión del usuario, 2026-12-14): necesita los 10 platos pesados y las claves.
- [x] 4.5 ~~Con el informe: fijar `VISION_PROVIDER`/`VISION_MODEL` recomendados en `.env.example`, cerrar PA-05 y SU-12 en `knowledge-base/10_preguntas_abiertas.md` y `09_decisiones_y_supuestos.md`, y actualizar la estimación de costo en engram.~~ → C-28b.

## 5. Documentación y cierre

- [x] 5.1 `knowledge-base/08_arquitectura_propuesta.md` (variables de entorno nuevas, funciones nuevas, tarea de pg_cron) y `07_flujos_principales.md` §Flujo 4 si cambió algún detalle.
- [x] 5.2 `pnpm typecheck`, `pnpm lint`, `pnpm test`, pgTAP y `pnpm test:funciones` en verde; `openspec validate --strict`.
