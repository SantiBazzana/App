# Proposal

## Why

Hoy solo se puede entrar a la app con la pantalla de **ingreso de desarrollo** (usuarios ficticios del seed, solo en builds de desarrollo). Sin un login real no hay socios reales, y todo lo que sigue depende de esto: unirse al gimnasio con una invitación (C-07), los consentimientos (C-06) y los entrenamientos. Es el siguiente paso del camino crítico (C-04 → C-51 → **C-05**).

Desde C-51 el login vive **dentro de la app de cada gimnasio** (DD-13). Un mismo email es un mismo usuario en todas las apps, y los datos personales van al perfil de cada cadena.

## What Changes

- **Registro con email y contraseña** en la app del gimnasio:
  - nombre, apellido, fecha de nacimiento (para detectar menores, RN-AU-04) y sexo;
  - contraseña de 8 o más caracteres, con letras y números.
- **Verificación del email con un código de 6 dígitos** que llega por mail y se escribe en la app. No hace falta abrir links, que con una app por gimnasio obligarían a configurar un link distinto para cada app.
- **Inicio de sesión con email y contraseña, Google y Apple.** En iOS, si se ofrece Google, también Apple (RN-AU-01). Google y Apple usan el inicio de sesión nativo del teléfono.
- **Recuperar la contraseña** con un código de 6 dígitos por mail y una contraseña nueva.
- **Sesión**: se renueva sola mientras la app está abierta; si vence o se revoca, la app vuelve a la bienvenida. Cerrar sesión ya existe (C-04).
- **Sin filtrar cuentas**: los mensajes de error no revelan si un email está registrado. Hay límites de intentos (rate limit).
- **Base**: el perfil de cada cadena toma del registro, además del nombre y el apellido, la fecha de nacimiento y el sexo, validados (amplía el trigger de C-51).
- **Panel web**: `/login` y `/recuperar-clave` para el staff, con sesión del lado del servidor (Supabase SSR) y rutas protegidas.
- **BREAKING (solo desarrollo)**: se quita la pantalla de ingreso de desarrollo de C-04. Los usuarios del seed entran por el login real con su contraseña de desarrollo.

## Capabilities

### New Capabilities
- `acceso-a-la-cuenta`: registro, verificación del email, inicio de sesión con email, Google y Apple, recuperación de la contraseña, vencimiento de la sesión y mensajes que no revelan cuentas, en la app y en el panel web.

### Modified Capabilities
- `identidad-y-perfil`: el perfil de la cadena toma del registro la fecha de nacimiento y el sexo, además del nombre y el apellido.

## Impact

- **Base**: migración que amplía `privado.crear_perfil_cadena` y tests pgTAP; `supabase/config.toml` con confirmación de email, códigos de 6 dígitos, política de contraseñas, plantillas de mail y proveedores Google y Apple con secretos por variable de entorno.
- **App móvil**: pantallas de registro, verificación, ingreso y recuperación; `expo-apple-authentication` y una librería de Google Sign-In nativo. Los dos requieren un development build (no funcionan en Expo Go).
- **Panel web**: primeras pantallas de `apps/web` (login y recuperar contraseña), `@supabase/ssr` y protección de rutas.
- **Governance CRÍTICO**: no se escribe código hasta que el usuario apruebe este plan. Es **visual**: después del plan va el mockup.
- **Fuera del código**: para probar Google y Apple de verdad hacen falta credenciales reales (proyecto de Google Cloud y cuentas de Apple de cada gimnasio). En este change se implementan y se prueban con dobles; la prueba real queda como verificación manual para cuando haya credenciales (a más tardar en C-49).
