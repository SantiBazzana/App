# Proposal

## Why

Hoy una cadena nueva, sus sedes, su Jefe de Administradores y sus invitaciones solo se pueden crear con SQL o con el seed (IN-03): nadie sin acceso técnico puede sumar un gimnasio, y el panel del gimnasio llega recién en la Fase 3. Para lanzar la Fase 1 (C-26) la plataforma necesita una forma segura y auditada de dar de alta un cliente y de invitar en bloque a los socios que ya tiene (RN-AU-06), con mails con la marca de la cadena.

## What Changes

- **Sección de plataforma en el panel web** (`/plataforma`, grupo `(plataforma)`), solo para superadministradores. Cualquier otra persona recibe 403, tanto en las páginas como en las acciones.
  - Cadenas: lista, alta (nombre, slug, plan), suspensión y reactivación, cambio de plan.
  - Marca: nombre de la app, color de acento y logo, con una vista previa.
  - Sedes: alta, cierre y reapertura.
  - Jefe de Administradores inicial: con nombre, apellido y email. Si la persona no tiene cuenta, se crea sin contraseña y recibe un mail para crearla. Después se suma como Jefe.
  - Invitaciones: alta (rol, sede, usos, vencimiento), revocación y QR descargable que apunta a `/invitacion/<código>`.
- **Alta masiva de socios** (RN-AU-06):
  - se sube un CSV (nombre, email, sede) y se valida fila por fila, con un reporte de errores antes de confirmar;
  - al confirmar se crea un lote con una invitación de un uso por email y se manda un mail a cada persona con la marca de la cadena;
  - el avance del lote muestra sumados, pendientes, sin enviar y con error de envío, y permite reenviar.
- **Registro de acciones de la plataforma**: cada acción del superadmin queda en una tabla de solo agregado, en la misma transacción que la acción. No guarda el contenido del CSV.
- **Servicio de mails transaccionales**:
  - interfaz con dos proveedores, Resend y el capturador de mails de Supabase local (Mailpit);
  - plantillas con la marca de la cadena;
  - la clave de Resend vive solo en las variables de entorno del servidor.
  - C-52 lo reutiliza.
- **Script CLI** `pnpm tools:crear-gimnasio` como alternativa a la pantalla. Usa las mismas RPC, con el mismo control y el mismo registro.
- **Checklist de alta de un cliente nuevo** (DD-13) en `apps/mobile/clientes/`.

## Capabilities

### New Capabilities
- `plataforma-superadmin`: acceso exclusivo del superadmin, gestión de cadenas, marca, plan, sedes, Jefe inicial, invitaciones con QR, registro de acciones y script CLI.
- `alta-masiva-de-socios`: CSV de socios, validación y reporte, lote de invitaciones individuales, envío, avance y reenvío.
- `mails-transaccionales`: envío de mails con la marca de la cadena detrás de un proveedor intercambiable, con los secretos solo en el servidor.

### Modified Capabilities
- `invitaciones-a-la-cadena`: el superadmin puede revocar invitaciones, y una invitación individual guarda el nombre de la persona y su estado de envío.

## Impact

- **Base**:
  - una migración nueva con la tabla `accion_plataforma` y la tabla `lote_alta`, ambas con RLS;
  - columnas nuevas en `invitacion` (lote, nombre, envío);
  - el bucket `marcas`, con sus políticas;
  - las RPC de plataforma nuevas;
  - registro de acciones en las RPC de C-02 cuando las llama un superadmin.
  - Tests pgTAP, incluido el rechazo `SIN_PERMISO` a jefes, admins y socios en cada RPC.
- **Panel web**:
  - páginas y Server Actions de `/plataforma`;
  - un cliente con service role, solo de servidor y solo para crear la cuenta del Jefe;
  - dependencia `qrcode`;
  - variables de entorno nuevas: `SUPABASE_SERVICE_ROLE_KEY`, `MAIL_PROVEEDOR`, `RESEND_API_KEY`, `MAIL_REMITENTE` y `NEXT_PUBLIC_SITIO_URL`.
- **`packages/shared`**: lectura y validación del CSV, plantillas e interfaz de mails, y orquestación del alta del Jefe, todo con tests.
- **Herramientas**: `tools/crear-gimnasio.ts` y el script raíz `tools:crear-gimnasio`.
- **Governance ALTO**: no se escribe código hasta que el usuario apruebe el plan. Es **visual**: requiere un mockup aprobado antes de `apply`.
