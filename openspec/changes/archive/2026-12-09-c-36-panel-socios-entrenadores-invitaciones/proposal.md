## Why

El panel del gimnasio (C-35) ya tiene marco, guardas y navegación por rol, pero Socios, Equipo y Sedes siguen en "Pronto". Hoy solo el superadministrador puede invitar en bloque (C-08), nadie puede dar de baja a un socio y el código de mostrador solo se abre desde la app. Sin esto, la cadena depende de la plataforma para sumar y sacar gente, y no se destraban C-39 (rutinas asignadas), C-40 (vista del entrenador) ni C-43 (avisos).

## What Changes

- **Socios** (`/panel/[cadena]/socios`):
  - el jefe y los admins de sede ven los socios de su alcance (activos y dados de baja), buscan por nombre o email y filtran por sede y estado;
  - invitan a una persona por email (mail con la marca de la cadena) o le pasan un enlace o QR de un uso;
  - dan de baja a un socio: la membresía pasa a `baja` y **no se borra ningún dato personal** (RN-TE-02); volver a invitarlo la reactiva.
- **El entrenador** ve en Socios, solo lectura, los socios de sus sedes que le comparten el progreso (`socios_visibles_entrenador`). No ve emails ni invita (RN-AU-05).
- **Alta masiva desde el panel** (`/socios/alta`): el mismo flujo de C-08 (CSV → revisión → lote de invitaciones de un uso atadas al email → mail → avance y reenvío), ahora para el jefe (toda la cadena) y los admins de sede (solo filas de sus sedes). Se ven los lotes y su avance.
- **Código de mostrador en el panel** (RN-AU-07): el mismo código temporal de C-07 (usos ilimitados, una sede, 15 minutos, se cierra a mano) se puede abrir también desde el panel. Muestra el código grande para que la persona lo escriba en la app, y el QR al costado. **No hay QR fijo por sede**: un cartel impreso permitiría que cualquiera se sume (decisión del usuario, 2026-12-09).
- **Invitaciones pendientes**: lista de invitaciones vigentes del alcance con reenviar y revocar, para el jefe y los admins de sede (hoy solo revoca el superadmin).
- **Equipo** (`/equipo`):
  - el jefe ve y gestiona a los admins de sede y a los entrenadores de toda la cadena; el admin de sede, a los entrenadores de sus sedes;
  - invitar por email con rol (admin de sede o entrenador), sumar a una persona del equipo a otra sede, quitarla de una sede y ver las invitaciones de staff pendientes.
- **Sedes** (`/sedes`): el jefe crea, edita y cierra sedes; el admin de sede edita nombre, dirección y zona horaria de las suyas. Cada sede muestra cuántos socios y cuánto equipo tiene.
- Las secciones Socios, Equipo y Sedes dejan de estar en "Pronto".

## Capabilities

### New Capabilities

- `socios-del-gimnasio`: listado de socios del alcance, baja de un socio, invitación individual y código de mostrador desde el panel.
- `equipo-y-sedes-del-gimnasio`: pantallas de Equipo (admins de sede y entrenadores por sede, invitaciones de staff) y de Sedes en el panel.

### Modified Capabilities

- `alta-masiva-de-socios`: el alta masiva, el avance y el reenvío los pueden usar también el Jefe de Administradores y los administradores de sede (solo sus sedes) desde el panel.
- `invitaciones-a-la-cadena`: el jefe y los admins de sede también pueden revocar y reenviar las invitaciones de su alcance.
- `panel-del-gimnasio`: Socios, Equipo y Sedes pasan a estar disponibles.

## Impact

- **Base de datos** (migración nueva, con pgTAP):
  - RPC `socios_de_mi_alcance` (activos y en baja, con email, solo para jefe y admin de sede) y `dar_de_baja_socio`;
  - las RPC de alta masiva, lotes, envíos, reenvío y revocación de C-08 se abren al jefe y a los admins de sede según su alcance, y la política de `lote_alta` también;
  - `crear_invitacion` acepta el nombre de la persona invitada.
- **Web** (`apps/web`): páginas de Socios, Alta, Lotes, Equipo y Sedes bajo `app/(panel)/panel/[cadena]/`, Server Actions con `permisoDeSeccion`, servicio del panel en `lib/panel/` que reusa el CSV, los mails y el QR de C-08, textos en `i18n/es-AR.ts` y estilos con tokens.
- **Compartido** (`packages/shared`): se reusan `leerCsvSocios`, los esquemas y las plantillas de mail. Si hace falta, se suman esquemas Zod del panel.
- **Tests**: pgTAP (alcance del admin de sede, otra cadena, baja sin borrar datos, entrenador sin permisos), Vitest e integración del servicio, y Playwright de las pantallas.
- **Governance**: ALTO. Toca permisos y funciones de la base: el plan y los mockups se aprueban antes de escribir código.
