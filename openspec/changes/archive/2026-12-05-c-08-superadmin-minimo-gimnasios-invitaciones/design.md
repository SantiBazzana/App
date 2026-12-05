# Design

## Context

- C-02 ya dejó RPC de plataforma, todas `security definer` y con `privado.es_superadmin()`:
  - `admin_plataforma_crear_cadena`, `admin_plataforma_cambiar_estado_cadena`;
  - `crear_sede` y `cerrar_sede`;
  - `alta_jefe_admin` y `baja_jefe_admin`;
  - `crear_invitacion`.
  Nadie las usa desde una interfaz.
- C-07 dejó el canje, con la invitación atada a un email y el canje automático al registrarse.
- C-05 dejó el panel web con sesión SSR (`clienteServidor`, proxy que exige sesión) y el flujo `/recuperar-clave` con un código de 6 dígitos.
- La marca de la cadena vive en `gimnasio` (`nombre_app`, `color_acento`, `logo_path`) y la app ya la lee.

Governance **ALTO**: este plan se aprueba antes de escribir código. Es visual: después del plan va el mockup.

## Goals / Non-Goals

**Goals**
- Que un superadmin dé de alta un cliente completo sin SQL: cadena, plan, marca, sedes, Jefe inicial e invitaciones con QR.
- Que invite en bloque a los socios actuales de una cadena con un mail por persona, vea quién se sumó y reenvíe.
- Que nadie más pueda hacerlo (403 y `SIN_PERMISO`) y que todo quede registrado.
- Un servicio de mails intercambiable, probado contra el capturador local, sin depender todavía de una cuenta de Resend.

**Non-Goals**
- El superadmin completo de la Fase 6: facturación, ABM de planes, métricas globales y base global de ejercicios y alimentos.
- El panel del gimnasio. En la Fase 3 el Jefe y los admins hacen el alta masiva y el QR por sede (C-36), reutilizando lo de acá.
- Crear superadministradores. Se marca `perfil.es_superadmin` por SQL (documentado), nunca desde la app.
- Edición de datos de sedes más allá de alta, cierre y reapertura.

## Decisions

### D1 — Rutas y acceso
- Grupo de rutas `apps/web/src/app/(plataforma)/plataforma/…`, con estas URL:
  - `/plataforma` (cadenas);
  - `/plataforma/cadenas/nueva`;
  - `/plataforma/cadenas/[id]` (secciones Datos y marca, Sedes, Jefes, Invitaciones, Alta masiva);
  - `/plataforma/cadenas/[id]/lotes/[lote]`;
  - `/plataforma/registro`.
- El `layout` del grupo llama a `exigirSuperadminEnPagina()`, que lee `perfil.es_superadmin` con la sesión del usuario. Si no lo es, llama a `forbidden()` de Next (403, con `experimental.authInterrupts`) y muestra la página `forbidden.tsx`. Sin sesión, el proxy ya manda a `/login`.
- Si `forbidden()` no estuviera disponible en Next 16.4, se reemplaza por una página 403 propia con `notFound()` como respaldo. Se verifica al empezar el apply.
- `/panel` muestra el enlace "Plataforma" solo al superadmin. El login no cambia.

### D2 — Autorización en tres capas (cada acción)
1. **Server Action**: toda acción empieza con `exigirSuperadmin()`. Si falla, devuelve `{ ok: false, estado: 403, error: "SIN_PERMISO" }` sin tocar nada más. Es la verificación que piden los tests del 403.
2. **RPC**: toda escritura pasa por una RPC `security definer` que vuelve a exigir `privado.es_superadmin()` y responde `SIN_PERMISO`. La base es la barrera real: la interfaz y la acción solo adelantan el error (RN-PV-05).
3. **RLS**: las tablas nuevas solo las lee el superadmin y nadie las escribe directo.

Las acciones usan el **cliente con la sesión del usuario** (`clienteServidor`), no la service role. Así `auth.uid()` identifica al superadmin en el registro y en las RPC.

### D3 — Service role: un solo uso, solo en servidor
- `apps/web/src/lib/supabase/servicio.ts` empieza con `import "server-only"` y lee `SUPABASE_SERVICE_ROLE_KEY`, sin prefijo `NEXT_PUBLIC_`. Si se importa desde un componente de cliente, el build falla.
- La service role se usa **solo** para crear la cuenta de Auth del Jefe inicial cuando no existe (`auth.admin.createUser`). Nada más: ni lecturas ni escrituras de tablas.
- `.env.example` documenta la variable vacía. En Vercel va como secreto de servidor.

### D4 — Registro de acciones (`accion_plataforma`)
- Tabla `accion_plataforma (id, actor_id, accion, gimnasio_id, detalle jsonb, creado_en)`.
- Se escribe con `privado.registrar_accion(accion, gimnasio, detalle)` **dentro** de cada RPC, en la misma transacción: si la acción falla, no queda registro, y no hay acción sin registro.
- Acciones registradas:
  - de cadena: `crear_cadena`, `cambiar_estado_cadena`, `cambiar_plan`, `actualizar_marca`;
  - de sede: `crear_sede`, `cerrar_sede`, `reabrir_sede`;
  - de Jefes: `alta_jefe_admin`, `baja_jefe_admin`;
  - de invitaciones: `crear_invitacion`, `revocar_invitacion`, `alta_masiva`, `reenviar_invitaciones`.
- Las RPC de C-02 (`crear_sede`, `cerrar_sede`, `alta_jefe_admin`, `baja_jefe_admin`, `crear_invitacion` y las dos de plataforma) se reemplazan con `create or replace` para registrar **solo cuando el que llama es superadmin**. Su comportamiento para jefes y admins no cambia, y los tests de C-02 siguen pasando.
- RLS: solo lectura para el superadmin. `insert`, `update` y `delete` revocados a `authenticated` y `anon`: es de solo agregado.
- `detalle` guarda identificadores y cantidades, **nunca** emails, nombres ni el contenido del CSV (RN-AU-08: minimizar datos personales).
- Pantalla `/plataforma/registro`: últimas 200 acciones, con filtro por cadena.

### D5 — Jefe de Administradores inicial
- El superadmin escribe nombre, apellido y email. Al confirmar, la acción sigue estos pasos:
  1. RPC `admin_plataforma_usuario_por_email(email)`: solo superadmin, lee `auth.users` y devuelve el id o null.
  2. Si no existe, crea la cuenta con la service role: `auth.admin.createUser({ email, email_confirm: true, user_metadata: { nombre, apellido } })`, **sin contraseña**. El trigger de C-02 crea el perfil.
  3. RPC `alta_jefe_admin(usuario, cadena)`, que ya existe y registra la acción.
  4. Mail de bienvenida con la marca de la cadena y un enlace a `/recuperar-clave?email=…` para "Crear tu contraseña". El flujo de C-05 le manda un código a ese email, así que entrar prueba que el email es suyo.
- **Alternativa descartada**: una invitación con rol `jefe_admin`. El panel web no tiene registro y una cadena nueva todavía no tiene app publicada (DD-13), así que el Jefe no tendría dónde canjearla.
- **Riesgo aceptado**: si el email está mal escrito, la cuenta queda sin usar (no tiene contraseña). El superadmin da de baja a ese Jefe y carga el correcto.

### D6 — Cadena, plan y marca
- Alta: nombre, slug (sugerido a partir del nombre y editable, con el mismo formato que el check de la base) y plan (de los planes activos; el ABM de planes queda para la Fase 6). Usa `admin_plataforma_crear_cadena`.
- RPC nuevas:
  - `admin_plataforma_actualizar_marca(cadena, nombre, nombre_app, color_acento, logo_path)`;
  - `admin_plataforma_cambiar_plan(cadena, plan)`.
  Suspender y reactivar usa `admin_plataforma_cambiar_estado_cadena`, con confirmación en la interfaz. La baja definitiva no se ofrece en F1.
- **Logo**:
  - bucket `marcas`, público de lectura, porque el logo se muestra sin sesión en la landing y en los mails;
  - formatos PNG, JPEG o WebP, hasta 1 MB. **Sin SVG**, para no servir scripts desde el dominio de Storage;
  - ruta `<gimnasio_id>/logo-<timestamp>.<ext>`;
  - políticas de Storage: sube y borra solo el superadmin. El Jefe lo hará desde el panel en la Fase 3.
- **Color de acento**: hex validado con Zod y en la base. La vista previa muestra un botón y un texto con ese color sobre los fondos oscuro y claro, y avisa si el contraste del texto sobre el acento queda por debajo de 4.5:1. El cálculo de contraste va en `packages/shared`, con tests.

### D7 — Sedes
- Alta con `crear_sede`, cierre con `cerrar_sede`, y reapertura con la RPC nueva `admin_plataforma_reabrir_sede`. Todas registran la acción.
- Una sede cerrada no admite invitaciones nuevas, como ya hace `crear_invitacion`.

### D8 — Invitaciones y QR
- Se crean con `crear_invitacion`: rol socio, entrenador o admin de sede, sede, usos y vencimiento.
- Se revocan con la RPC nueva `admin_plataforma_revocar_invitacion`, que completa `revocada_en`. Un canje posterior responde `INVITACION_INEXISTENTE` (C-07).
- El QR codifica `${NEXT_PUBLIC_SITIO_URL}/invitacion/<código>`, que el lector de C-07 ya acepta.
  - Se muestra como SVG, generado en el servidor con `qrcode`.
  - Se descarga como PNG desde el route handler `/plataforma/invitaciones/[id]/qr`, que también exige superadmin (403).

### D9 — Alta masiva por CSV
- **Lectura**: `leerCsvSocios(texto)` en `packages/shared` es una función pura con tests.
  - Encabezados `nombre`, `email` y `sede`, sin distinguir mayúsculas.
  - Separador `,` o `;` (el Excel en español usa `;`), BOM, comillas y fin de línea CRLF o LF.
  - Hasta 1 MB y 5000 filas.
  - Valida cada fila con Zod: `NOMBRE_VACIO`, `EMAIL_INVALIDO`, `EMAIL_REPETIDO` (en el archivo), `SEDE_VACIA`.
  - Normaliza el email en minúsculas y sin espacios.
- **Dos pasos**:
  1. *Revisar*: la acción lee y valida el archivo, resuelve cada sede por su nombre entre las sedes activas de la cadena (`SEDE_INEXISTENTE` o `SEDE_CERRADA`) y pregunta a la base qué emails ya son socios activos (`YA_ES_SOCIO`) o tienen una invitación vigente sin canjear en la cadena (`YA_INVITADO`). Devuelve el reporte **sin guardar nada**.
  2. *Confirmar*: la acción repite la validación del lado del servidor (no confía en el reporte del navegador) y llama a `admin_plataforma_alta_masiva(cadena, nombre_archivo, filas jsonb)`. En una transacción, esa RPC crea el lote y una invitación de socio de un uso por email, atada al email y a la sede, con vencimiento a 30 días. Vuelve a saltear duplicados por si cambiaron entre los dos pasos y registra la acción con las cantidades.
- **Modelo**:
  - tabla `lote_alta (id, gimnasio_id, nombre_archivo, filas_validas, filas_con_error, creado_por, creado_en)`, con RLS de solo superadmin;
  - columnas nuevas de `invitacion`: `lote_id`, `nombre_invitado` (para el saludo del mail), `enviada_en`, `envios` y `error_envio`.
  - El nombre del invitado es un dato personal de la cadena (RN-AU-08): solo lo ven quienes ya ven la invitación (sin cambios de RLS).
- **Envío**:
  - después de confirmar, la acción manda los mails en tandas de 100 (la API batch de Resend);
  - el resultado de cada tanda se guarda con `admin_plataforma_registrar_envios(ids, error)`;
  - si la acción se corta a mitad de camino, las que faltan quedan "Sin enviar" y se mandan desde el avance con "Enviar pendientes".
- **Avance**: RPC `admin_plataforma_avance_lote(lote)` con los totales, más la lista paginada. Cada persona queda en uno de estos estados:
  - *sumado*: la invitación está canjeada;
  - *pendiente*: enviada, no canjeada y vigente;
  - *sin enviar*;
  - *error de envío*;
  - *vencida*.
- **Reenvío**: `admin_plataforma_reenviar(ids)` vuelve a mandar **el mismo código** (está atado al email, así que reenviarlo no da acceso a nadie más).
  - Si la invitación venció, corre su vencimiento a 30 días más.
  - No reenvía una invitación ya canjeada ni una a la que se le mandó un mail hace menos de 10 minutos, para evitar spam.
  - Se puede reenviar de a una o a todas las pendientes del lote.
- **Plazo de una acción**: un CSV de miles de filas puede tardar más que el límite de una función de Vercel. El envío se corta a los 50 segundos y lo que falta queda como "Sin enviar", para retomarlo desde el avance.

### D10 — Servicio de mails
- **Interfaz** en `packages/shared/src/mails/`, que sirve tanto para Node como para Deno (C-52 puede usarla desde una Edge Function):
  ```ts
  type Mail = { para: string; asunto: string; html: string; texto: string };
  type ResultadoEnvio = { ok: true; id: string } | { ok: false; error: string };
  interface EnviadorDeMails { enviar(mails: Mail[]): Promise<ResultadoEnvio[]> }
  ```
- **Proveedores**: solo usan `fetch`, sin SDK.
  - `crearEnviadorResend({ clave, remitente })` usa `POST https://api.resend.com/emails/batch`;
  - `crearEnviadorMailpit({ url })` usa `POST /api/v1/send` del Mailpit de `supabase start` (puerto 54324), así los mails se ven en el capturador local;
  - `crearEnviadorEnMemoria()` es para los tests.
- **Elección**: la hace `enviadorDelServidor()` en `apps/web/src/lib/mails.ts` (`server-only`), con `MAIL_PROVEEDOR` = `resend` o `mailpit`.
  - En desarrollo el valor por defecto es `mailpit`.
  - En producción, sin `RESEND_API_KEY` ni `MAIL_REMITENTE`, **falla cerrado**: no manda nada y responde un error claro.
- **Plantillas**: funciones puras que devuelven asunto, HTML y texto plano.
  - `mailInvitacionSocio({ cadena, nombre, codigo, url })` y `mailBienvenidaJefe({ cadena, nombre, url })`;
  - llevan la marca de la cadena (nombre de la app, logo y color de acento) y escapan todo el texto que viene del usuario;
  - los colores neutros salen de `@app/ui-tokens`, en tema claro, porque los mails no admiten variables CSS (regla 9);
  - los textos van en el módulo i18n compartido, en voseo.
- **Resend sin cuenta todavía**: todo el desarrollo y los tests van contra Mailpit y el enviador en memoria. La clave se le pide al usuario solo cuando haya que probar un envío real, y va únicamente en el entorno del servidor (`.env.local`, que no se versiona, o en Vercel).

### D11 — Script CLI `pnpm tools:crear-gimnasio`
- Es `tools/crear-gimnasio.ts` y corre con Node 26, que ejecuta TypeScript sin dependencias nuevas. Recibe argumentos (`--nombre`, `--slug`, `--plan`, `--sede` repetible, `--jefe-email`, `--jefe-nombre`, `--jefe-apellido`, `--invitacion-socios N`).
- Ingresa **como un superadmin**, con `SUPERADMIN_EMAIL` y `SUPERADMIN_CLAVE` del entorno, y llama a las mismas RPC. Pasa por el mismo control y el mismo registro que la pantalla.
- Usa la service role solo para crear la cuenta del Jefe, igual que en D3.
- La orquestación "crear o encontrar al Jefe, darlo de alta y mandarle el mail" vive en `packages/shared/src/plataforma/`, con dependencias inyectadas, y la comparten la acción y el script.
- Al final imprime el resumen: id de la cadena, sedes y código de invitación con su URL.

### D12 — Checklist DD-13
- `apps/mobile/clientes/ALTA_DE_CLIENTE.md`:
  1. crear la cadena (pantalla o script);
  2. archivo `apps/mobile/clientes/<id>.ts`, con el `slugCadena` igual al slug de la base;
  3. assets de marca;
  4. cuentas de tienda del gimnasio;
  5. build de EAS.

### D13 — Textos
- Textos nuevos en `apps/web/src/i18n/es-AR.ts`, en la sección `plataforma`, en voseo.
- Los mensajes de error de las RPC se traducen con una función pura `mensajeDeError(codigo)`, con tests.

## Notas del apply (2026-12-05)

Cambios respecto del plan aprobado. Ninguno cambia el alcance ni las reglas de acceso.

- **D1, 403 real**: `forbidden()` funciona en Next 16.4 con `experimental.authInterrupts` y se usa en el layout. Pero la respuesta ya salió como 200 cuando corre dentro de Suspense (que exige `cacheComponents`). Por eso el proxy también responde **403** a `/plataforma/**` cuando la sesión no es de un superadmin: hace un rewrite con `status: 403`, y la página muestra la misma pantalla 403. Las páginas leen la sesión por pedido (`connection()`), cada una dentro de su propio Suspense.
- **D5, "Falta crear la contraseña"**: GoTrue completa `encrypted_password` con una clave al azar aunque no se pase ninguna, así que no sirve para saber si la persona eligió la suya. La cuenta creada por la plataforma lleva `app_metadata.creado_por_plataforma = true`. La persona no puede editar ese campo. `admin_plataforma_jefes` marca `con_contrasena = false` mientras esté ese flag y la persona no haya ingresado nunca (`last_sign_in_at` nulo).
- **D9, avance**: no hay RPC `admin_plataforma_avance_lote`. El avance se arma con la lista de invitaciones del lote y un resumen calculado en `servicio.ts` (`resumenLote`), sin otra consulta. Se sumaron dos RPC de lectura:
  - `admin_plataforma_lotes(cadena)`, para "Lotes anteriores";
  - `admin_plataforma_registro(cadena?)`, para el registro: últimas 200 acciones con el email del autor y el nombre de la cadena.
- **D9, modelo**: `lote_alta` guarda `invitadas`, `salteadas` (ya socias o ya invitadas, según la base) y `filas_con_error` (errores del archivo), en vez de `filas_validas`. El registro muestra como salteadas la suma de las dos últimas.
- **Tipos de las RPC**: los tipos generados declaran los argumentos de texto como `string`, sin null. Las RPC tratan el texto vacío como null (`nullif(trim(x), '')`), y los opcionales llevan `default null`.
- **D11, CLI**: Node 26 ejecuta TypeScript, pero no resuelve imports sin extensión ni el alias `@/`. `tools/cargador.ts` (con `module.registerHooks`, sin dependencias) resuelve las dos cosas. Así el script reusa el mismo `servicio.ts` del panel: mismas validaciones, mismas RPC, mismo registro. El test (`crear-gimnasio.integracion.test.ts`) lo corre también como proceso con credenciales de Jefe y espera `SIN_PERMISO`.
- **CI**: el job de base corre también `pnpm --filter web test:integracion`, con la service role local que da `supabase status`.

## Risks / Trade-offs

- **Cuentas del Jefe creadas sin verificación previa**: se acepta, porque la cuenta no tiene contraseña hasta que la persona prueba que es dueña del email con el código de recuperación.
- **Envío dentro de la acción**: para la Fase 1 (cientos a pocos miles de socios por cadena) alcanza con tandas y retomar. Una cola (pgmq o una Edge Function con cron) queda para C-36 si hace falta.
- **Bucket `marcas` público**: los logos no son datos personales. Se pierde la protección por URL firmada, que acá no aporta.
- **Sin Playwright en el repo**: el "end-to-end" se prueba con tests de integración de Vitest contra Supabase local y Mailpit, que ejercitan la lógica de las acciones (alta de cadena, sede, Jefe, invitación y alta masiva con mails). La interfaz se verifica en el navegador contra el mockup.

## Migration Plan

1. Tests pgTAP en rojo (`340_plataforma.test.sql`, `350_alta_masiva.test.sql`):
   - `SIN_PERMISO` para jefe, admin de sede, entrenador y socio en cada RPC nueva y en las de plataforma;
   - `anon` sin ejecución;
   - RLS de `accion_plataforma` y `lote_alta` entre cadenas y roles;
   - solo agregado del registro;
   - duplicados del alta masiva, envíos, reenvío y vencimiento;
   - políticas del bucket `marcas`.
2. Migración `20261214120000_plataforma_superadmin.sql`.
3. Tests y código de `packages/shared` (CSV, contraste, mails, orquestación del Jefe).
4. Panel web: acciones con su test de 403, páginas según el mockup y route handler del QR.
5. Tests de integración contra Supabase local y Mailpit.
6. Script CLI, checklist, `.env.example`, KB (US-090 e IN-03 resueltos) y `CHANGES.md`.

**Rollback**: revertir la rama. La migración solo agrega objetos y columnas que admiten null. Las RPC reemplazadas mantienen la firma y el comportamiento.

## Open Questions

Resueltas por el usuario el 2026-12-05: sí a las cuatro.
1. **Jefe inicial** (D5): ¿cuenta creada por la plataforma y mail para crear la contraseña con el flujo de recuperación?
2. **Vencimiento de las invitaciones del alta masiva**: ¿30 días, renovables al reenviar?
3. **Remitente de los mails**: Resend exige un dominio verificado. Hasta tenerlo, `MAIL_REMITENTE` queda como `(TBD)` y solo se usa Mailpit.
4. **Logo sin SVG**: ¿alcanza con PNG, JPEG o WebP?

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-05; política `system-and-mockups`; pantallas nuevas en el panel web)
- Mockups: `openspec/changes/c-08-superadmin-minimo-gimnasios-invitaciones/mockups/`
- Plan (proposal, design y specs): approved (2026-12-05, by user)
- Approval: approved (2026-12-05, by user)
- Preview: rendered (2026-12-05, `mockups/previews/`: 10 pantallas a 1440 × 900 y 390 × 844, más el avance en claro; sin scroll horizontal)
- Visual verify: passed (2026-12-05, `mockups/verify/`). Las 10 pantallas a 1440 × 900 y 390 × 844, más el avance en claro, con datos reales de la base local:
  - flujo recorrido de punta a punta: cadena (con el error de identificador repetido), logo PNG, dos sedes, Jefe nuevo, invitación con QR, CSV de 5 filas (3 listas y 2 con error), lote y registro;
  - 403 real para un Jefe;
  - mails de invitación y de bienvenida del Jefe en Mailpit;
  - sin errores de consola y sin scroll horizontal.
  
  Se corrigieron dos diferencias:
  - (menor) faltaba el encabezado de la tabla de sedes, y el botón decía "Sumar un Jefe" en vez de "Sumar Jefe";
  - (menor) el filtro del registro se partía en dos líneas, y "filas salteadas" no sumaba las filas con error del archivo.
  
  Diferencias aceptadas:
  - el filtro del registro tiene botón "Filtrar", porque funciona sin JavaScript;
  - en el lote, los filtros con 0 personas no se muestran;
  - la lista de invitaciones dice "Rol · sede".
  
  Las demás diferencias son de datos: el mockup usa una cadena con más historia.
