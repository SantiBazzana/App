## Context

C-27 dejó en la base `foto_comida`, `analisis_ia` (estado `pendiente|reintentando|ok|error`, `intentos` ≤ 3, tokens, costo, `error_codigo`, `dia_cadena`), las RPC de servidor `reservar_analisis_ia` (atómica, idempotente por foto, rechaza con `FOTO_AJENA`, `CADENA_INACTIVA`, `IA_DESHABILITADA`, `SIN_CONSENTIMIENTO`, `CUOTA_AGOTADA`) y `registrar_resultado_analisis_ia` (suma intento, tokens y costo; `ok` y `error` son finales), el bucket privado `fotos-comida` y, en `packages/shared`, `URL_FIRMADA_FOTO_COMIDA_SEGUNDOS`, `rutaFotoComida`, `CODIGOS_RESERVA_IA` y `ANALISIS_IA_POR_SOCIO_DIA`. C-43 dejó la cola de notificaciones con push (`notificacion`, `enviar-push` cada minuto por pg_cron + pg_net con la clave de Vault `clave_limpieza`). La búsqueda de alimentos (`buscar_alimentos`) ya usa `privado.normalizar` y `pg_trgm`.

Falta lo que analiza: la Edge Function, el cruce con la base, la cola de reintentos y la elección del modelo (PA-05). Governance ALTO: diseño aprobado por el usuario el 2026-12-14.

## Goals / Non-Goals

**Goals:**
- Un análisis confiable y barato por foto, con el proveedor cambiable por variables de entorno.
- Valores finales tomados de la base propia cuando hay coincidencia (DD-08, RN-IA-04).
- Fallas del modelo que no hacen perder la foto ni la cuota: cola con backoff y aviso al terminar.
- Un benchmark reproducible que decida proveedor, modelo y costo real por foto.

**Non-Goals:**
- Pantallas de la app (captura, vista previa, resultado editable, confirmación): C-29.
- Guardar ítems de comida: la confirmación del socio es de C-29 (RN-IA-05); C-28 solo devuelve la propuesta.
- Mostrar el análisis en la pantalla Notificaciones de la app: C-29 (acá solo se crea la notificación y sale la push).
- Cambiar la cuota, el bucket o la privacidad definidos en C-27.

## Decisions

### D1 — Contrato de `analizar-foto`
`POST /functions/v1/analizar-foto` con la sesión del socio y `{ foto_id }` (Zod).
1. `usuarioDelPedido` → sin sesión, 401 `SIN_SESION`.
2. `reservar_analisis_ia(usuario, foto)` → los códigos de C-27 se devuelven tal cual (403 `FOTO_AJENA`, `CADENA_INACTIVA`, `IA_DESHABILITADA`, `SIN_CONSENTIMIENTO`; 429 `CUOTA_AGOTADA`).
3. Si el análisis devuelto ya es `ok`, se responde su resultado sin llamar al modelo; si está `reintentando`, se responde 202 con ese estado (no se duplica el trabajo de la cola).
4. Si está `pendiente`, se procesa (D3) y se responde 200 `{ analisis_id, estado: "ok", resultado }` o 202 `{ analisis_id, estado: "reintentando" }`, o 422 con el código del error final.

Es síncrono en el caso normal (el socio espera unos segundos con la pantalla de "analizando"); solo los fallos pasan a la cola. La app también puede leer `analisis_ia.respuesta_json` por RLS (C-27 ya lo permite).

Alternativa descartada: todo asíncrono con cola desde el primer intento. Agrega latencia de hasta un minuto en el caso feliz.

### D2 — La imagen viaja dentro del pedido al modelo
La función descarga el archivo del bucket privado con la clave de servicio (sin URL firmada), verifica que sea JPEG y lee el ancho y alto del encabezado (sin decodificar la imagen). Si no es JPEG o el lado mayor supera 1024 px, el análisis termina en `error` con `IMAGEN_INVALIDA` (no cuenta para la cuota). La imagen se manda en base64 dentro del pedido al proveedor.

Así funciona igual en local (Supabase local no es accesible desde internet) y en producción, no existe ninguna URL de la foto fuera del servidor y el tamaño queda controlado (SU-12). *(Ajuste del apply: el diseño aprobado decía URL firmada de 60 s; la descarga directa con la clave de servicio es más simple y no deja ninguna URL.)*

### D3 — Pipeline de un intento
Orquestación pura en `packages/shared/src/ia-fotos/analisis.ts` con dependencias inyectadas (descargar, proveedor, cruzar, reloj), para probarla en Vitest sin red:
1. Prompt de sistema + esquema JSON (alimentos con nombre genérico en español, gramos estimados, kcal, proteínas, carbohidratos, grasas, confianza 0–1; `hay_comida`; `ocultos_probables`). El prompt pide ignorar personas y texto de la foto.
2. Llamada con timeout de 30 s.
3. Validación Zod. Si falla, **un** segundo pedido con un prompt de corrección que incluye el error de validación. Si vuelve a fallar → `error` final con `JSON_INVALIDO` (sin cola: reintentar no lo arregla).
4. `hay_comida = false` o lista vacía → `ok` con `sin_alimentos: true` (D6).
5. Cruce con la base (D4) y armado del resultado.
6. `registrar_resultado_analisis_ia` con la suma de tokens y costo de los pedidos del intento (el de corrección incluido). El pedido de corrección no suma un intento: un intento es una corrida completa del pipeline.

Errores que van a la cola: timeout, 429, 5xx y error de red del proveedor. Errores finales: `JSON_INVALIDO`, `IMAGEN_INVALIDA`, `FOTO_NO_ENCONTRADA`, 4xx del proveedor que no sea 429 (`PROVEEDOR_RECHAZO`), y cualquier código de reserva cuando lo reprocesa la cola (por ejemplo, el socio retiró `fotos_ia`).

### D4 — Cruce con la base propia
RPC nueva `public.cruzar_alimentos_ia(p_usuario uuid, p_gimnasio uuid, p_nombres text[])`, solo `service_role`, `stable`. Por cada nombre devuelve el mejor alimento no borrado entre los globales y los personales del socio en esa cadena, con el mismo criterio de `buscar_alimentos` (`privado.normalizar`, `similarity` sobre nombre y sinónimos) y un umbral de 0,6 (primero el nombre igual sin acentos ni mayúsculas); a igual parecido gana el global verificado. Máximo 20 nombres. *(Ajuste del apply: con 0,45, "puré de calabaza" coincidía con "Puré de papas"; 0,6 es el umbral conservador que pide el riesgo de coincidencias erróneas.)* Devuelve `alimento_id`, nombre y valores por 100 g, o nada.

Con coincidencia, kcal y macros = valores por 100 g de la base × gramos del modelo / 100 (cálculo en `packages/shared`, con test). Cada ítem lleva `fuente: "base" | "modelo"`, el `alimento_id` si hay, y conserva los valores del modelo para el benchmark y para que C-29 marque las estimaciones.

### D5 — Resultado guardado en `respuesta_json`
```json
{ "version": 1, "sin_alimentos": false,
  "alimentos": [{ "nombre": "milanesa de carne", "gramos": 180, "confianza": 0.8,
                  "fuente": "base", "alimento_id": "…",
                  "kcal": 412, "proteinas": 31.2, "carbohidratos": 18.0, "grasas": 23.1,
                  "modelo": { "kcal": 390, "proteinas": 28, "carbohidratos": 20, "grasas": 21 } }],
  "preguntas": [{ "clave": "aceite_manteca", "destacada": true }, … ] }
```
Esquema Zod `resultadoAnalisisIaSchema` en `packages/shared`, que también usa C-29. No guarda la respuesta cruda del modelo.

### D6 — Foto sin comida **(aprobado 2026-12-14)**
Termina `ok` con `sin_alimentos: true` y la app muestra "No detectamos alimentos" con acceso a la carga manual. Como el análisis costó, **cuenta para la cuota**.

### D7 — Preguntas por lo invisible **(aprobado 2026-12-14)**
Siempre las mismas tres, de una constante en `packages/shared`: aceite o manteca, salsas o aderezos, azúcar en bebidas (RN-IA-06). El modelo solo puede marcar cuáles son más probables (`ocultos_probables`) para destacarlas; nunca saca ninguna. Los textos visibles los pone C-29 desde i18n; acá viajan claves.

### D8 — Cola de reintentos **(aprobado 2026-12-14)**
Migración:
- `analisis_ia.proximo_intento_en timestamptz` y `analisis_ia.reclamado_en timestamptz`, con índice parcial `where estado = 'reintentando'`.
- `registrar_resultado_analisis_ia` gana `p_proximo_intento_en` (se recrea la función; solo `service_role`): obligatorio con `reintentando`, nulo en los finales. Si el que falla es el 3.er intento, la Edge Function lo registra directamente como `error` con `REINTENTOS_AGOTADOS` (y la base sigue rechazando un 4.º intento con `INTENTOS_AGOTADOS`).
- `public.reclamar_analisis_ia_pendientes(p_limite int)`, solo `service_role`: marca `reclamado_en` con `for update skip locked` en los `reintentando` vencidos (y en los reclamados hace más de 5 min, por si una corrida murió) y los devuelve.
- Edge Function `reintentar-analisis-ia` (clave de Vault en el encabezado, como `enviar-push`): reclama, vuelve a llamar a `reservar_analisis_ia` para revalidar consentimiento, cadena e IA (es idempotente y no consume cuota), y corre el pipeline de D3.
- pg_cron cada minuto → `privado.pedir_reintentos_ia()` con `net.http_post`; sin los secretos de Vault no hace nada (igual que las tareas de C-25 y C-43).

Backoff (constante en `packages/shared`): 2.º intento al minuto del 1.º, 3.º a los 5 minutos del 2.º. Peor caso ≈ 6 minutos hasta el error final.

### D9 — Push al terminar **(aprobado 2026-12-14)**
Solo cuando el resultado llega por la cola (el socio ya no está esperando en la pantalla). `registrar_resultado_analisis_ia`, al pasar a `ok` o `error` un análisis con más de un intento, inserta una `notificacion` de tipo nuevo `analisis_ia` con `analisis_id`. Texto sin datos de comida: "Tu análisis de comida está listo" o "No pudimos analizar tu foto. Podés cargar la comida a mano." Datos de la push: tipo e `analisis_id`. Se envía siempre (es la respuesta a un pedido del socio), sin preferencia nueva. La entrega sigue siendo de `enviar-push`: `push_pendientes` suma la columna `analisis_ok` para elegir el texto y `referencia_id` trae el `analisis_id`. Hasta C-29 la bandeja de la app no muestra estas notificaciones (`mis_notificaciones` y `notificaciones_sin_leer` las excluyen; `packages/shared` separa `TIPOS_NOTIFICACION_BANDEJA`).

### D10 — Proveedores y costo
`supabase/functions/_compartido/vision/`: un adaptador por proveedor con la misma interfaz `(imagen, prompt, esquema) → { texto, tokensEntrada, tokensSalida }`, usando `fetch` directo a la API (sin SDK, para no cargar dependencias en Deno): `anthropic`, `google`, `openai` y `simulado`. `VISION_PROVIDER` y `VISION_MODEL` son obligatorios; si faltan, la función responde 503 `IA_NO_CONFIGURADA` sin reservar cuota. La clave es una sola, `VISION_API_KEY`, la del proveedor elegido. El proveedor `simulado` devuelve respuestas fijas elegidas por el comentario (marcador COM) del JPEG de prueba (`simulado:sin_comida`, `simulado:falla:1:TIMEOUT`, `simulado:json_invalido`, ...) y solo se acepta si `SUPABASE_URL` es local; `config.toml` lo deja configurado en local y CI.

Costo: tabla `PRECIOS_VISION` en `packages/shared` (USD por millón de tokens de entrada y salida, por modelo, con la fecha en que se verificó el precio en la página oficial). Un modelo sin precio en la tabla cuenta como configuración inválida (503 `IA_NO_CONFIGURADA`), para no guardar costos en 0 por error.

### D11 — Benchmark (PA-05) **(aprobado 2026-12-14)**
`tools/benchmark-vision.ts` (`pnpm tools:benchmark-vision`, Node con su TypeScript nativo y `tools/cargador.ts`, como los demás scripts del repo); la lógica (manifiesto, medición, métricas, elección e informe) vive en `packages/shared/src/ia-fotos/benchmark.ts` con tests. Reusa los adaptadores y el prompt reales; comprime las fotos con `sharp` (devDependency de la raíz, solo para este script) igual que la app. Claves del benchmark: `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, solo en la sesión de quien lo corre.

**Dataset (pregunta 1 → b):** 40 platos de Nutrition5k (Google Research, CC BY 4.0, gratis; se citan en el informe) más 10 platos argentinos pesados por el equipo. Del dataset público se bajan solo las fotos cenitales y la planilla de pesos y kcal de los 40 platos elegidos, no el conjunto completo. Los 10 platos propios:

| # | Plato | Qué pone a prueba |
|---|---|---|
| 1 | Milanesa de carne con puré de papas | Empanado y frito, dos componentes |
| 2 | Dos empanadas de carne al horno | Relleno que no se ve |
| 3 | Tira de asado y chorizo con ensalada mixta con aceite | Grasa de la carne y aderezo |
| 4 | Fideos con tuco y queso rallado | Salsa que tapa la porción |
| 5 | Dos porciones de pizza de muzzarella | Queso y aceite, porción por unidades |
| 6 | Guiso de lentejas | Plato mezclado, ingredientes ocultos |
| 7 | Porción de tarta de verdura | Masa y relleno |
| 8 | Dos medialunas y café con leche con azúcar | Panificado y azúcar en la bebida |
| 9 | Choripán con chimichurri | Pan, embutido y aderezo |
| 10 | Pollo al horno con papas | Piel, aceite de cocción, porción grande |

Cada plato se pesa por ingrediente antes de servir (incluido el aceite usado al cocinar, en gramos o cucharadas) y se fotografía con el celular como lo haría un socio. Se agregan 2 fotos sin comida (no entran en el error de kcal).

**Fotos (pregunta 2 → a):** fuera del repo (`BENCHMARK_FOTOS_DIR`); en `docs/benchmark-vision/` se versionan solo `manifiesto.csv` (archivo, origen `nutrition5k|propio`, plato, ingredientes y gramos, kcal y macros de referencia) y el informe. Las kcal de referencia de los platos propios se calculan con la base propia; las de Nutrition5k son las del dataset.

**Candidatos (pregunta 3 → a):** Claude Haiku 5.5, Claude Sonnet 5.5, Gemini 3.6 Flash y GPT-5.4 mini. Las claves las carga el usuario en su entorno; nunca se commitean. Precios a verificar en las páginas oficiales al correrlo.

**Criterio (pregunta 4 → a):** el más barato con error absoluto medio de kcal ≤ 20 % y ≥ 98 % de JSON válido (tras la corrección); si empatan, el de menor latencia p95. Las métricas se reportan para el total y por origen; si el error de los 10 platos propios supera en más de 1,5 veces al de Nutrition5k en el modelo elegido, se suman más platos argentinos antes de cerrar PA-05.

Corre cada foto en cada modelo, comprimida igual que la app (≤ 1024 px, JPEG 0,7), y mide: error absoluto porcentual de kcal (medio y p90), error de proteínas, % de JSON válido al primer pedido y tras corrección, latencia p50/p95, tokens y costo por foto, y fotos sin comida detectadas. Informe `docs/benchmark-vision/informe-AAAA-MM-DD.md` con la tabla y la recomendación; actualiza PA-05, SU-12 y `.env.example`.

### D12 — Tests (TDD)
- Vitest (`packages/shared`): esquema del modelo, corrección de JSON inválido (válido al 2.º, inválido dos veces), timeout → `reintentando`, 3.er fallo → `error`, foto sin comida, imagen > 1024 px o no JPEG, cruce con y sin coincidencia, cálculo por 100 g, costo por tabla, backoff, preguntas siempre presentes.
- pgTAP: `cruzar_alimentos_ia` (global, personal propio, personal ajeno no, borrado no, umbral), permisos de las RPC nuevas (solo `service_role`), `registrar_resultado_analisis_ia` con `proximo_intento_en`, reclamo con `skip locked`, notificación `analisis_ia` solo tras la cola, export y borrado del titular con las columnas nuevas si corresponde.
- Integración (`pnpm test:funciones`, proveedor `simulado`): caso feliz, cuota agotada (4.º pedido → 429), sin sesión, foto ajena, imagen grande, cola completa hasta `ok` y hasta `error` con notificación creada.

## Risks / Trade-offs

- [Fotos de comida a un tercero] → los tres proveedores no entrenan con datos de API por defecto; se documenta en la política de privacidad junto al consentimiento `fotos_ia`, y la imagen viaja sin datos de la persona.
- [Precios que cambian] → tabla fechada en `packages/shared` y el costo real queda en `analisis_ia`; un desvío se ve en el informe del benchmark y en los costos guardados.
- [Coincidencias erróneas con la base] → umbral conservador y valores del modelo conservados; C-29 deja editar todo antes de guardar.
- [El dataset del benchmark depende de trabajo manual (pesar 50 platos)] → el código no espera al benchmark: se implementa con el proveedor configurable y el informe se agrega cuando esté el dataset.
- [Timeout de la Edge Function] → timeout del modelo en 30 s y a lo sumo dos pedidos por intento; lo demás va a la cola.

## Migration Plan

Una migración nueva (`20270104120000_analisis_ia_cola.sql`): columnas de cola, recreación de `registrar_resultado_analisis_ia`, `cruzar_alimentos_ia`, `reclamar_analisis_ia_pendientes`, valor `analisis_ia` en `tipo_notificacion` con su columna y check, tarea de pg_cron. Sin backfill (no hay análisis en producción). Rollback: revertir la migración; la IA se puede apagar por cadena con `ia_habilitada` sin tocar código.

## UI Mockups

- Design system revision: 1
- Decision: no (no UI) — 2026-12-14. Las pantallas son de C-29.

## Open Questions

Ninguna. El usuario aprobó el diseño el 2026-12-14: pregunta 1 → b (40 platos de Nutrition5k + 10 argentinos pesados, lista en D11) y el resto con la opción recomendada: fotos fuera del repo; 4 candidatos; el más barato con error ≤ 20 % y JSON ≥ 98 %; la foto sin comida cuenta para la cuota; push solo por la cola y sin preferencia; siempre las tres preguntas; backoff de 1 y 5 min; sin proveedor por defecto hasta el benchmark (`simulado` en local y CI), y C-28 se archiva con el informe y PA-05 cerrada. *(Cambio del 2026-12-14, pedido del usuario: la corrida del benchmark y el cierre de PA-05 pasan al change C-28b `benchmark-vision-pa05`; C-28 se puede archivar sin el informe. Hasta entonces producción no tiene proveedor y `analizar-foto` responde 503 `IA_NO_CONFIGURADA`.)*
