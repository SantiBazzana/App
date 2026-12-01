# Tasks

> Governance CRÍTICO: no empezar hasta que el usuario apruebe proposal, design y specs. Visual: no empezar las secciones 4 y 5 hasta que el mockup esté aprobado.

## 1. Dominio y base (TDD)

- [x] 1.1 Esquemas Zod `esquemaRegistro` y `esquemaContrasena` en `packages/shared` (D2); verificar con tests Vitest: contraseña sin número, sin letra y corta; fecha futura y anterior a 1900; sexo inválido
- [x] 1.2 Tests pgTAP en rojo y migración `20261202120000_registro_a_perfil_cadena.sql` (D3): el perfil de la cadena toma fecha de nacimiento y sexo válidos del registro y deja vacíos los inválidos; verificar con `pnpm test:db` en verde y tipos regenerados
- [x] 1.3 `supabase/config.toml` (D1, D2, D7): confirmación de email, códigos de 6 dígitos, política de contraseñas, plantillas en `supabase/templates/`, límites de intentos y proveedores Google y Apple por variable de entorno; verificar con `pnpm db:reset` y un registro contra la base local que llega a Mailpit con un código de 6 dígitos

## 2. Mockups

- [x] 2.1 Mockup de ingreso, registro, código, recuperación, errores y estados de carga en la app, y de `/login`, `/recuperar-clave` y `/panel` en la web, renderizado a 390 × 844 y 1440 × 900 con capturas en `mockups/previews/`; registrar la aprobación del usuario en `design.md`

## 3. Lógica de autenticación (sin UI)

- [x] 3.1 `mensajeDeError` (D6) con tests de cada código de Supabase, y servicio de autenticación de la app (registro, verificación, ingreso, recuperación, Google y Apple con nonce) con tests usando dobles de Supabase y de los módulos nativos
- [x] 3.2 Renovación de la sesión con `AppState` (D5); verificar con un test de navegación: sesión revocada → bienvenida

## 4. App móvil (después del mockup aprobado)

- [x] 4.1 Pantallas de ingreso, registro, código y recuperación según el mockup, botones de Google y Apple según la configuración del cliente y la plataforma (D4), y borrado del ingreso de desarrollo (D9); verificar con tests de cada escenario de `acceso-a-la-cuenta` de la app
- [x] 4.2 Verificar contra Supabase local: registro → código desde Mailpit → ingreso → "Todavía no sos parte de…"; recuperación con código; usuario del seed entra con su contraseña de desarrollo

## 5. Panel web (después del mockup aprobado)

- [x] 5.1 `@supabase/ssr`, `proxy` de Next 16 y función de rutas públicas con tests Vitest (D8)
- [x] 5.2 `/login`, `/recuperar-clave` y `/panel` provisorio según el mockup; verificar contra Supabase local con un usuario del seed y la redirección de una ruta protegida

## 6. Verificación

- [x] 6.1 Verificación visual de la app (web de Expo) y del panel contra el mockup aprobado (capturas en `mockups/verify/`, registrar `Visual verify`)
- [x] 6.2 `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-05-auth-email-google-apple --strict` en verde; bundle de producción sin el ingreso de desarrollo
- [ ] 6.3 Pendiente manual (fuera de este change): prueba real de Google y Apple con credenciales y un development build, a más tardar en C-49
