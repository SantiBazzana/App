# Design

## Context

C-04 dejó la estructura de la app con una pantalla de **ingreso de desarrollo** (solo `__DEV__`). C-51 fijó que cada gimnasio tiene su propia app (DD-13): un mismo email es un mismo usuario de Supabase Auth en todas, y los datos personales van a `perfil_cadena`, que se crea al activarse la primera membresía (C-07 la crea al canjear una invitación). `apps/web` existe solo como esqueleto de Next.js 16.

Governance **CRÍTICO** (autenticación): este documento se aprueba antes de escribir código.

## Goals / Non-Goals

**Goals**
- Registro, verificación del email, ingreso con email, Google y Apple, y recuperación de la contraseña en la app de cada gimnasio.
- Login y recuperación en el panel web, con sesión del lado del servidor y rutas protegidas.
- Que funcione igual en N apps por gimnasio sin configurar links distintos por app.
- Mensajes de error que no revelen qué emails existen, y límites de intentos.

**Non-Goals**
- Unirse a un gimnasio con un código o QR (C-07). Después del registro, la persona ve "Todavía no sos parte de…" (C-51) hasta canjear una invitación.
- Consentimientos, términos y flujo del tutor de menores (C-06).
- Mails con la marca de cada gimnasio (servicio de mails de C-07).
- Credenciales reales de Google y Apple, y su prueba de punta a punta (manual, a más tardar en C-49).
- Google y Apple en el panel web (el staff entra con email y contraseña).

## Decisions

### D1 — Códigos de 6 dígitos en lugar de links
- La verificación del registro y la recuperación usan un **código de 6 dígitos** enviado por mail (`verifyOtp` de Supabase con `type: "signup"` y `type: "recovery"`). La persona lo escribe en la app.
- **Por qué**: con una app por gimnasio, un link de confirmación tendría que abrir la app correcta (un esquema y una URL de redirección por cliente, y universal links por dominio). El código funciona igual en todas las apps y en la web.
- `config.toml`: `enable_confirmations = true`, `otp_length = 6`, `otp_expiry = 3600`, y plantillas en `supabase/templates/` que muestran `{{ .Token }}`.
- **Alternativa descartada**: magic links o links de confirmación con deep links por cliente. Funcionan, pero suman configuración por cada gimnasio nuevo y fallan si el link se abre en otro teléfono.

### D2 — Validación compartida del registro
- Un esquema Zod en `packages/shared` (`esquemaRegistro`, `esquemaContrasena`) valida nombre, apellido, fecha de nacimiento (no futura, no anterior a 1900), sexo y contraseña (8 o más caracteres, con letra y número). Lo usan la app y la web, con tests (regla dura 6, TDD).
- La misma política de contraseñas se configura en Supabase (`minimum_password_length = 8`, `password_requirements = "letters_digits"`), para que no dependa del cliente.

### D3 — Datos del registro hacia el perfil de cada cadena
- El registro manda nombre, apellido, fecha de nacimiento y sexo como metadatos del usuario (`options.data`).
- Una migración amplía `privado.crear_perfil_cadena` (C-51) para copiar también la fecha de nacimiento y el sexo cuando son válidos; si no, quedan vacíos (spec "Datos del registro inválidos").
- **Por qué**: los metadatos los carga el propio usuario, así que la base valida antes de copiar. Las validaciones de edad y de menores (RN-AU-04) siguen en C-06.

### D4 — Google y Apple nativos
- **Apple**: `expo-apple-authentication` solo en iOS, con nonce (se genera crudo, se pasa a Apple su SHA-256 con `expo-crypto`, y a Supabase el crudo) y `signInWithIdToken({ provider: "apple" })`. Apple entrega el nombre solo la primera vez: si viene, se guarda en los metadatos.
- **Google**: `@react-native-google-signin/google-signin` (inicio de sesión nativo) y `signInWithIdToken({ provider: "google" })`.
- **En Android no se ofrece Apple**: RN-AU-01 solo lo exige en iOS, y en Android requeriría abrir el navegador con un deep link por cliente.
- Los IDs de cliente de Google (iOS y web) van en la configuración de cada cliente (`clientes/<cliente>.ts`, opcionales). Si un cliente no los tiene, la app no muestra el botón de Google, y en iOS tampoco hace falta Apple. Los clientes de desarrollo no los tienen.
- En Supabase, el proveedor de Apple acepta una lista de IDs (los bundle IDs de cada app) y el de Google una lista de clientes autorizados; se configuran por variables de entorno, nunca en el repo.
- Los dos módulos nativos requieren un **development build** (no Expo Go). En los tests se reemplazan por dobles.

### D5 — Sesión
- `supabase-js` renueva el token solo; en React Native se activa y desactiva la renovación con `AppState` (recomendación de Supabase).
- Si la renovación falla, `onAuthStateChange` emite `SIGNED_OUT`, `useSesion` queda sin sesión y `Stack.Protected` (C-04/C-51) vuelve a la bienvenida. No hace falta lógica nueva de navegación.

### D6 — Errores sin filtrar cuentas
- Una función pura `mensajeDeError(error)` traduce los códigos de Supabase a textos en español (i18n), con tests:
  - `invalid_credentials` → "El email o la contraseña no son correctos";
  - `email_not_confirmed` → lleva a la pantalla del código y reenvía uno;
  - `over_request_rate_limit` y `over_email_send_rate_limit` → "Demasiados intentos…";
  - `otp_expired` → "El código no es válido o venció";
  - `weak_password` → la política de contraseñas.
- Registrarse con un email ya existente no da error (Supabase no lo revela con la confirmación activa): la app pasa a la pantalla del código y ofrece "¿Ya tenés cuenta? Ingresá".
- La recuperación siempre muestra "Si el email está registrado, te mandamos un código".

### D7 — Límites de intentos
- `[auth.rate_limit]` en `config.toml`: inicios de sesión y registros, verificaciones de códigos y envío de mails por hora. En la nube se revisan en C-49 junto con el SMTP propio.
- La app muestra el mensaje de D6 y no reintenta sola.

### D8 — Panel web
- `@supabase/ssr` con cliente de servidor y de navegador; el `proxy` de Next 16 (antes `middleware`) refresca la sesión y redirige a `/login?siguiente=<ruta>` las rutas no públicas.
- Pantallas `/login` y `/recuperar-clave` (con código, D1), y un `/panel` provisorio que muestra el email y "Cerrar sesión". El panel real llega en C-35.
- La lógica de "qué rutas son públicas" es una función pura con tests (Vitest).
- Estilos con los tokens del design system (`@app/ui-tokens`); textos desde un módulo i18n es-AR de la web.
- La service role key no se usa: todo con la clave pública y RLS (regla dura 2).

### D9 — Adiós al ingreso de desarrollo
- Se borra `(auth)/ingresar.tsx` de C-04. Los usuarios del seed entran por el login real: su contraseña de desarrollo (`Desarrollo123!`) cumple la política, y sus emails ya están confirmados.

### D10 — Mails neutros por ahora
- Las plantillas de verificación y recuperación son neutras ("Tu código es 123456"), sin la marca de un gimnasio, porque Supabase usa una plantilla por proyecto. Los mails con la marca de cada gimnasio llegan con el servicio de mails de C-07 (Send Email Hook).

## Risks / Trade-offs

- **Sin credenciales reales, Google y Apple no se prueban de punta a punta en este change.** Se cubren con dobles y con la verificación del token del lado de Supabase en la verificación manual posterior. Riesgo aceptado y registrado en las tareas.
- **Development build obligatorio** para probar Google y Apple en el teléfono: Expo Go deja de alcanzar. La web de Expo sigue sirviendo para el flujo de email.
- **Misma contraseña en todas las apps** (DD-13): cambiarla en una la cambia en todas. Es esperable con el mismo email.
- **Límite de mails en local**: Mailpit recibe todo y el límite por hora (`email_sent`) solo aplica con SMTP propio, así que no frena las pruebas locales.
- **Registro con un email existente**: verificado contra Auth local, Supabase responde `user_already_exists`. La app lo trata igual que un registro nuevo (pasa al código), pero un pedido directo a la API sí revela que la cuenta existe. Mitigación: límites de intentos; riesgo residual aceptado y anotado para revisar en C-26 (hardening).

## Migration Plan

1. Tests en rojo: esquemas Zod (Vitest), `mensajeDeError` y pantallas (Jest/RNTL), rutas públicas de la web (Vitest) y pgTAP del trigger ampliado.
2. Migración `20261202120000_registro_a_perfil_cadena.sql` y `config.toml` (confirmaciones, códigos, contraseñas, plantillas, proveedores por variable de entorno, límites).
3. App: pantallas, servicio de autenticación, botones nativos detrás de la configuración del cliente, borrado del ingreso de desarrollo.
4. Web: `@supabase/ssr`, `proxy`, `/login`, `/recuperar-clave`, `/panel`.
5. Verificación contra Supabase local con Mailpit (registro, código, ingreso, recuperación) y visual contra el mockup.

**Rollback**: revertir la rama. La migración solo amplía una función; revertirla es volver a la versión de C-51.

## Open Questions

Para confirmar con el usuario junto con este plan:

1. **Edad mínima para registrarse**: la KB no define una. Propuesta: ninguna en el registro; los menores se tratan con la autorización del tutor (RN-AU-04, C-06).
2. **Apple en Android**: propuesta, no ofrecerlo (D4).
3. **Mails neutros** hasta C-07 (D10).
4. **Panel web solo con email y contraseña** por ahora (Non-Goals).

## UI Mockups

- Plan (proposal, design y specs): approved (2026-12-01, by user), con las 4 propuestas de Open Questions confirmadas

- Design system revision: 1
- Decision: yes — 2026-12-01 (política `system-and-mockups`; pantallas nuevas en la app y en la web)
- Mockups: `openspec/changes/c-05-auth-email-google-apple/mockups/`
- Approval: approved (2026-12-01, by user)
- Preview: rendered (2026-12-01, `mockups/previews/`: escritorio 1440 oscuro Cadena Norte y claro Cadena Sur; móvil 390 oscuro, sin scroll horizontal)
- Visual verify: passed with minor differences (2026-12-01, contra Supabase local con Mailpit: app en la web de Expo a 390 × 844 y panel a 1440 × 900 y 390 × 844, mockups/verify/ 00–09; sin errores de consola salvo los 400 esperados de la contraseña incorrecta)
- Pantallas:
  - app: ingreso (email, Google, Apple), registro, código de verificación, recuperar contraseña (email → código y contraseña nueva), errores y estados de carga;
  - web: `/login`, `/recuperar-clave` y `/panel` provisorio.

#### Diferencias encontradas en la verificación

| Prioridad | Pantalla | Esperado (mockup) | Observado | Decisión |
|---|---|---|---|---|
| minor | Ingreso (app) | Botones de Apple y Google | No aparecen en los clientes de desarrollo | Correcto según D4: los clientes de desarrollo no tienen IDs de Google; los botones se cubren con tests y la prueba real queda para C-49 |
| minor | Panel · /recuperar-clave | Código en 6 casillas | Un solo campo con los dígitos espaciados | Más simple y accesible en la web (pegar y autocompletar); misma función |
| minor | Panel · /panel | Email completo | En móvil el email se corta con "…" | Para que "Cerrar sesión" entre en una línea |

Hallazgos corregidos durante la verificación:
- Campos con error: quedaba una línea vacía debajo de cada campo (se usaba `" "` para marcar el borde); ahora solo cambia el borde.
- Foco en la web: el contorno del navegador aparecía adentro del campo; se reemplazó por el borde de acento del mockup (app y panel).
- Logo del panel: con `<img>` el SVG (que usa `currentColor`) salía oscuro; ahora se dibuja con máscara CSS desde `design-system/assets/logo.svg`.
- `/panel`: Next 16 avisaba `Date.now()` durante el prerender; la parte con la sesión se marca dinámica con `connection()`.
