# Arquitectura Propuesta

## Patrones aplicados

| Patrón | Dónde se usa | Por qué |
|---|---|---|
| Multi-tenant de base compartida + RLS | Todas las tablas de Postgres | Aislamiento por gimnasio aplicado en la base, no en el cliente (RN-TE-01, RN-PV-05) |
| Offline-first con outbox | Sesión de entrenamiento en vivo (móvil) | Señal mala en los gimnasios; no perder series (RN-EN-01) |
| IDs generados en el cliente + upsert idempotente | Entrenamientos, series, comidas | Reintentos de sync seguros sin duplicados |
| Snapshot de valores | Ítems de comida | El historial no cambia si se corrige un alimento |
| Lógica de dominio pura compartida | `packages/shared` (Epley, Mifflin-St Jeor, volumen, validación 15 %, conversión de unidades) | Mismo cálculo en móvil, web y servidor; fácil de testear |
| Backend-for-frontend en Edge Functions | IA, PDF, invitaciones, push, borrado de cuenta | Secretos, cuotas y reintentos fuera del cliente |
| Theming por tokens | App y panel | Marca blanca: los colores del gimnasio se inyectan como tokens |
| Una app por cliente (DD-13) | App móvil: `apps/mobile/clientes/<cliente>.ts` + `app.config.ts` (`APP_CLIENTE`) | Cada cadena tiene su app en las tiendas con su nombre, ícono e identificadores; mismo código, un build por cliente |
| Feature folders | Móvil y web | Cada módulo (entrenamiento, nutrición...) es autocontenido |

## Estructura de directorios

```
App/
├── apps/
│   ├── mobile/                 # Expo + Expo Router
│   │   ├── clientes/           # configuración de cada app por cadena (DD-13)
│   │   ├── app/                # rutas: (auth), (tabs)/inicio|entrenamiento|nutricion|perfil, sesion/[id]
│   │   └── src/
│   │       ├── features/       # entrenamiento, rutinas, ejercicios, nutricion, progreso, perfil
│   │       ├── offline/        # SQLite, esquema local, outbox, sincronizador
│   │       ├── theme/          # tokens + marca del gimnasio
│   │       └── lib/            # supabase client, i18n es-AR, unidades
│   └── web/                    # Next.js (App Router)
│       └── src/app/
│           ├── (panel)/        # admin y entrenador
│           ├── (plataforma)/   # superadmin
│           ├── compartido/[token]/
│           └── invitacion/[codigo]/
├── packages/
│   ├── shared/                 # tipos, esquemas zod, cálculos de dominio, enums
│   └── ui-tokens/              # tokens de diseño compartidos
├── supabase/
│   ├── migrations/             # SQL versionado (tablas, RLS, RPC, cron)
│   ├── functions/              # Edge Functions (Deno)
│   ├── seed.sql                # datos ficticios
│   └── tests/                  # pgTAP (RLS y RPC)
├── data/
│   └── importadores/           # scripts ARGENFOODS / USDA / ejercicios
├── design-system/
├── knowledge-base/
└── openspec/
```

## Seguridad

- **Autenticación**: Supabase Auth (email/contraseña, Google, Apple). JWT de vida corta con refresh. Un hook de claims agrega las membresías activas (`gimnasio_id`, `rol`) al token.
- **Autorización**: RLS en todas las tablas (`enable row level security` + `force` en tablas sensibles). Helpers SQL `es_miembro(gimnasio_id, rol)`, `alcanza_sede(sede_id, rol)` (jefe_admin: toda la cadena; admin de sede y entrenador: sus sedes), `tiene_consentimiento(usuario_id, tipo)`, `es_entrenador_de(socio_id)` (comparten al menos una sede y el socio dio `compartir_entrenador`, DD-12). Las RPC de métricas son `security definer` y devuelven solo agregados. Cada tabla con políticas tiene tests pgTAP que prueban acceso cruzado entre gimnasios y entre roles. Además, una matriz única (C-26, `supabase/tests/440_matriz_acceso.test.sql` y `445_matriz_storage.test.sql`) declara quién ve y escribe cada tabla y cada bucket, y falla si aparece una tabla sin declarar. La revisión de seguridad del MVP está en `docs/lanzamiento/revision-seguridad.md`.
- **Datos sensibles**: buckets privados (`fotos-comida`, `fotos-progreso`, `fotos-entreno`) con rutas `usuario_id/...` y políticas de Storage; URLs firmadas de vida corta (≤ 10 min).
- **Fotos de comida** (C-27): bucket `fotos-comida` (solo JPEG, 2 MB) con ruta `<usuario_id>/<gimnasio_id>/<foto_id>.jpg`. Primero se registra la fila en `foto_comida` y después se sube el archivo; no se reemplaza. Ni el personal ni el superadmin las leen. La app y las funciones piden URLs firmadas con `URL_FIRMADA_FOTO_COMIDA_SEGUNDOS` (600 s; Storage no permite limitarlo desde la base). Las fotos sin confirmar, y las de comidas borradas (24 h después del borrado), se borran con `limpiar-media-huerfana`; la cuenta y la exportación del titular las incluyen.
- **Análisis de fotos con IA** (C-28): Edge Function `analizar-foto` (sesión del socio, `{ foto_id }`). Reserva la cuota con `reservar_analisis_ia`, baja la foto del bucket con la clave de servicio, acepta solo JPEG de 1024 px o menos, pide al modelo un JSON validado con Zod (una corrección si viene mal) y cruza cada alimento con la base con `cruzar_alimentos_ia`. Los fallos reintentables (timeout, 429, 5xx, red) quedan en `reintentando` y los toma la Edge Function `reintentar-analisis-ia`, que `pg_cron` llama cada minuto (`privado.pedir_reintentos_ia`, clave de Vault `clave_limpieza`) con backoff de 1 y 5 min y 3 intentos como máximo. Un análisis que termina después de la cola avisa con una push `analisis_ia` sin datos de comida. Adaptadores en `supabase/functions/_compartido/vision/`; la orquestación y los precios, en `packages/shared/src/ia-fotos/`.
- **Fotos de ejercicios personales** (C-11): bucket privado `ejercicios-media` (JPEG, PNG o WebP; 5 MB) con ruta `<gimnasio_id>/<usuario_id>/<archivo>`. Sube y borra solo el dueño de la carpeta, miembro activo de una cadena activa; la ve el dueño o quien ve un ejercicio no borrado que la usa (así la copia de un duplicado muestra la foto del original). La app reduce la foto a 1280 px y JPEG 0,8 antes de subirla y la muestra con URLs firmadas de 10 minutos. Las fotos huérfanas (más de 24 h sin ningún ejercicio no borrado que las use) se borran una vez por día con `pg_cron` y la Edge Function `limpiar-media-huerfana` (C-26). Cifrado en reposo provisto por Supabase (AES-256 a nivel de disco). Ver PA-10 si se requiere cifrado a nivel de columna.
- **Validación de input**: Zod en el cliente y en las Edge Functions; constraints y checks en Postgres como última línea.
- **Secretos**: claves de IA, service role y pasarelas solo en secretos de Supabase/Vercel. La app móvil solo lleva la `anon key`.
- **Enlaces compartidos**: token de 32 bytes aleatorios, se guarda solo el hash SHA-256; rate limit en la verificación.
- **Auditoría**: los consentimientos y accesos de profesionales quedan registrados.
- **Menores**: bandera en el perfil + bloqueo de objetivos de déficit (RN-NU-08).

## Variables de entorno

| Variable | Descripción | Ejemplo | Sensible |
|---|---|---|---|
| `APP_CLIENTE` | Qué cliente (cadena) se compila: nombre, identificadores, cadena y color (DD-13) | `desarrollo-norte` | N |
| `EXPO_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase (por cliente: hoy todos apuntan a la misma base) | `https://xyz.supabase.co` | N |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clave pública anon | `eyJ...` | N (pública, protegida por RLS) |
| `EXPO_PUBLIC_SITIO_URL` | URL pública del panel: la app manda ahí el pedido de autorización al tutor (C-52). En desarrollo, `http://localhost:3000` | `https://panel.ejemplo.com` | N |
| `NEXT_PUBLIC_SUPABASE_URL` | Ídem, para la web | | N |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ídem, para la web | | N |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role (solo servidor: Next.js server y Edge Functions). En el panel, solo para crear cuentas del equipo (C-08, C-36) y para el pedido y la respuesta del tutor de un menor (C-52) | | **Y** |
| `MAIL_PROVEEDOR` | Proveedor de mails transaccionales: `resend` o `mailpit` (default en desarrollo; en producción solo `resend`, si falta no se manda nada) | `resend` | N |
| `RESEND_API_KEY` | API key de Resend (solo servidor) | | **Y** |
| `MAIL_REMITENTE` | Remitente de los mails (TBD hasta tener dominio) | `Plataforma <no-responder@ejemplo.com>` | N |
| `MAILPIT_URL` | Mailpit local para desarrollo y tests | `http://127.0.0.1:54324` | N |
| `NEXT_PUBLIC_SITIO_URL` | URL pública del panel: enlaces de invitación, QR y mails | `https://panel.ejemplo.com` | N |
| `SUPERADMIN_EMAIL` / `SUPERADMIN_CLAVE` | Credenciales con las que ingresa `pnpm tools:crear-gimnasio` (nunca en el repo) | | **Y** |
| `GOOGLE_OAUTH_CLIENT_ID` / `_SECRET` | OAuth Google (config de Supabase Auth) | | **Y** |
| `APPLE_SIGNIN_*` | Sign in with Apple (config de Supabase Auth) | | **Y** |
| `VISION_PROVIDER` | Proveedor del modelo de visión de `analizar-foto`: `anthropic`, `google`, `openai` o `simulado` (este último solo contra una Supabase local; `config.toml` lo deja en local y CI). Sin proveedor válido la función responde 503 `IA_NO_CONFIGURADA` (C-28). El de producción sale del benchmark de PA-05 | `anthropic` | N |
| `VISION_API_KEY` | API key del proveedor elegido (secreto de las Edge Functions, nunca en el cliente) | | **Y** |
| `VISION_MODEL` | ID del modelo; tiene que tener precio en `PRECIOS_VISION` (`packages/shared/src/ia-fotos/analisis.ts`) | `claude-haiku-5-5` | N |
| `OFF_USER_AGENT` | Nombre de la app ante Open Food Facts en `buscar-codigo-barras` (ellos lo piden; sin datos de personas). Sin él la función responde `no_disponible`. `OFF_MODO=simulado` (solo contra una Supabase local; `config.toml` lo deja en local y CI) responde sin red (C-45) | `AppGimnasios/1.0 (contacto@dominio)` | N |
| `ANTHROPIC_API_KEY` / `GEMINI_API_KEY` / `OPENAI_API_KEY` | Solo para `pnpm tools:benchmark-vision`, en la sesión de quien lo corre (C-28 D11) | | **Y** |
| `BENCHMARK_FOTOS_DIR` | Carpeta fuera del repo con las fotos del benchmark de visión | `C:\benchmark-vision` | N |
| `EXPO_ACCESS_TOKEN` | Envío de push vía Expo | | **Y** |
| `SHARE_LINK_BASE_URL` | Base de los enlaces compartidos | `https://app.ejemplo.com/compartido` | N |
| `PAYMENTS_*` | Pasarela de cobro (F4) | | **Y** |
| `EXPO_PUBLIC_ENTORNO` / `NEXT_PUBLIC_ENTORNO` | Entorno del build para Sentry: `staging` o `production` (C-26) | `staging` | N |
| `EXPO_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_DSN` | DSN de Sentry de la app y del panel. Sin DSN no se reporta nada (C-26) | `https://…@o0.ingest.sentry.io/0` | N (público) |
| `SENTRY_ORG` / `SENTRY_PROJECT` / `SENTRY_PROJECT_WEB` | Organización y proyectos de Sentry para subir sourcemaps (EAS y Vercel) | | N |
| `SENTRY_AUTH_TOKEN` | Token para subir sourcemaps a Sentry (solo EAS y Vercel) | | **Y** |
