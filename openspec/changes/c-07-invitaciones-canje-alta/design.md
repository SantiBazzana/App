# Design

## Context

C-02 creó la tabla `invitacion` (código de 8 caracteres sin ambiguos, rol, sede opcional, usos, vencimiento, revocación y email opcional) y la RPC `crear_invitacion`, con RLS que solo deja verlas a quien puede crearlas. C-05 dejó el registro y el ingreso reales: después de registrarse, la persona queda en "Todavía no sos parte de <gimnasio>" (C-51). C-51 fijó que cada app es de una sola cadena (DD-13): el canje tiene que respetar eso.

Governance **CRÍTICO** (crea membresías, toca RLS): este documento se aprueba antes de escribir código.

## Goals / Non-Goals

**Goals**
- Canjear un código o QR en la app de la cadena y quedar como miembro con el rol y la sede de la invitación.
- Canje automático de invitaciones individuales por email verificado.
- Que el canje sea seguro: transaccional, idempotente, sin carreras por el último uso, sin enumerar códigos y sin revelar emails ni cadenas.

**Non-Goals**
- Generar códigos, QR y la carga masiva de socios desde una pantalla (C-08).
- Mandar mails de invitación con la marca del gimnasio (pasa a C-08, ver Open Questions).
- Onboarding de consentimientos después del canje (C-06).
- Enlaces reales a las tiendas en la landing (C-49, cuando existan las apps publicadas).

## Decisions

### D1 — RPC en la base en lugar de Edge Function
- `public.canjear_invitacion(p_codigo text, p_slug text) returns table (gimnasio_id uuid, rol rol_membresia, ya_era_miembro boolean)`, `security definer`, `search_path ''`, solo para `authenticated`.
- **Por qué**: todo el canje es lógica de datos (validar, bloquear la fila, crear la membresía, descontar el uso) y entra en una sola transacción de Postgres, con tests pgTAP contra la base real (regla dura 8). Una Edge Function sumaría un salto de red, otro despliegue y otra superficie con la service role key, sin ganar nada.
- **Lo que se pierde**: el límite por IP del plan original. Se reemplaza por un límite por usuario (D5); con un alfabeto de 32 símbolos y 8 caracteres (más de un billón de códigos) y 10 intentos fallidos cada 15 minutos, probar códigos al azar no es viable.
- `CHANGES.md` y la KB (Flujo 1) se actualizan para reflejarlo.

### D2 — Orden de validación y códigos de error
Igual que las RPC de C-02 (sesión → cadena → estado → permiso → invariantes):
1. sesión (`SIN_SESION`) y límite de intentos (`DEMASIADOS_INTENTOS`, D5);
2. código normalizado (mayúsculas, sin espacios ni guiones); si no existe, está revocado, tiene email de otra cuenta o es de otra cadena que la del slug → `INVITACION_INEXISTENTE`;
3. (sin uso: el caso de otra cadena se informa como inexistente, ver abajo);
4. cadena suspendida o de baja → `CADENA_SUSPENDIDA`;
5. ya es miembro activo con ese rol → responde `ya_era_miembro = true`, sin descontar;
6. vencida → `INVITACION_VENCIDA`; agotada → `INVITACION_AGOTADA`;
7. crea o reactiva la membresía, suma la sede y descuenta un uso.
- **Lo que no se revela**: una invitación con email de otra cuenta o de otra cadena se informa como inexistente: no se filtra el email ni se confirma que el código exista en otro gimnasio. Decisión del usuario (2026-12-01): con una app por gimnasio (DD-13) un código de otra cadena no debería aparecer, así que no hace falta un mensaje propio.

- **Los errores del canje se devuelven, no se lanzan**: `canjear_invitacion` responde `(resultado, gimnasio_id, rol)`, con `resultado` = `OK`, `YA_ERA_MIEMBRO` o el código de error. Si lanzara una excepción, Postgres desharía también el registro del intento fallido (D5) y el límite no funcionaría. Solo `SIN_SESION` y `DEMASIADOS_INTENTOS` se lanzan, porque no registran nada.

### D3 — Concurrencia
- `select … for update` sobre la fila de la invitación antes de comparar `usos` con `usos_max`. Dos canjes simultáneos del último uso se serializan: el segundo ve la invitación agotada. El test pgTAP lo simula con dos transacciones vía `dblink`, o, si no hay `dblink`, con un test de integración en Node contra la base local.

### D4 — Membresía, sede y reactivación
- Rol de la invitación: socio, entrenador o admin de sede (C-02 no permite invitar profesionales).
- Si existe una membresía de baja con ese rol, se reactiva (`estado = 'activa'`, `baja_en = null`); si no, se crea. El trigger de C-51 crea el perfil de la cadena con los datos del registro (C-05).
- Sede: para socios se suma como sede habitual con un origen nuevo, `invitacion`; para staff, como sede de trabajo `asignada`. Valor nuevo del enum `origen_sede` en una migración.
- Después del canje la app llama a `refreshSession()` para que el token traiga la cadena nueva (los claims son solo una pista; la autorización sigue en la base).

### D5 — Límite de intentos fallidos
- Tabla `intento_canje (usuario_id, creado_en, exitoso)` con RLS: nadie la lee ni la escribe directo; solo la RPC (security definer).
- Más de 10 intentos fallidos en 15 minutos → `DEMASIADOS_INTENTOS`. Los intentos viejos se borran en el mismo canje (más de un día) para que la tabla no crezca; un job de pg_cron puede reemplazarlo más adelante.

### D6 — Canje automático por email
- `public.canjear_invitaciones_por_email(p_slug text) returns integer`: busca invitaciones vigentes, no revocadas ni agotadas, de la cadena del slug, cuyo email sea el del usuario actual con el email verificado (`auth.users.email_confirmed_at`), y las canjea con la misma lógica que D2. Devuelve cuántas canjeó.
- La app la llama una vez cuando la persona tiene sesión y `membresia = "no"` (C-51); si canjea alguna, recarga la membresía.
- **Alternativa descartada**: un trigger en `auth.users` al verificar el email. Canjearía en todas las cadenas a la vez y depende de cambios en el esquema de Auth; la RPC llamada desde la app del gimnasio respeta DD-13 y se testea igual.

### D7 — App móvil
- Pantalla `canjear` (código de 8 caracteres con el alfabeto de las invitaciones, en mayúsculas, aceptando pegar con espacios o guiones) y pantalla `escanear` con `expo-camera` (lector de QR). El QR puede traer el código solo o la URL `/invitacion/<código>`; una función pura `codigoDesdeQr` lo extrae, con tests.
- Sin sesión: el código se guarda en `AsyncStorage` (`invitacion:pendiente`) y la app lleva al registro; al iniciar sesión, `CadenaDeLaApp` lo canjea antes de decidir si muestra "Todavía no sos parte". Al canjear (bien o mal) se borra.
- La guarda de navegación no cambia: al canjear, la membresía pasa a "si" y `Stack.Protected` lleva a las pestañas.
- Textos de error desde i18n, con un mapeo puro `mensajeDeCanje(codigo)` testeado.

### D8 — Landing web
- `/invitacion/[codigo]` (pública, ya prevista en el proxy de C-05): página estática con los pasos y el código para copiar. No consulta la base: no revela si el código existe ni de qué cadena es (spec). Los enlaces a las tiendas quedan como `(TBD)` hasta C-49.

### D9 — Código de mostrador temporal (pedido del usuario, 2026-12-01)
- **Para qué**: en la recepción se suman varias personas a la vez; el admin abre un código con usos ilimitados, lo muestra como QR y lo cierra al terminar.
- **Base**:
  - `invitacion.usos_max` admite `null` = ilimitado (migración: se quita el `not null`; los checks existentes siguen valiendo porque una comparación con `null` no los rompe). Un código ilimitado nunca está agotado.
  - `abrir_codigo_mostrador(p_sede uuid) returns (id, codigo, vence_en)`: rol socio, sede obligatoria, usos ilimitados y vencimiento a 15 minutos. Permisos como `crear_invitacion`: Jefe de Administradores (todas sus sedes) o admin de esa sede; la cadena activa.
  - `renovar_codigo_mostrador(p_id uuid)`: corre el vencimiento a 15 minutos más; solo quien lo creó (o un superadmin) y si no está revocado.
  - `cerrar_codigo_mostrador(p_id uuid)`: lo revoca en ese momento (`revocada_en = now()`); un canje posterior da `INVITACION_INEXISTENTE` (D2).
- **App**: en Perfil, para Jefe y admins de sede, la fila "Generar código de invitación". Si tiene más de una sede, primero elige la sede. La pantalla muestra el QR (con el enlace `/invitacion/<código>`) y el código grande, mantiene la pantalla encendida (`expo-keep-awake`), renueva el código cada 5 minutos mientras está abierta y lo cierra al salir, también si la app pasa a segundo plano por más de 15 minutos (vence solo).
- **Por qué 15 minutos**: si la app se cierra de golpe, el código no queda activo para siempre; y es tiempo de sobra entre renovaciones.
- **Riesgo aceptado**: mientras está abierto, cualquiera que vea el QR puede sumarse a esa sede. Es la intención (mostrador); la ventana corta y el cierre explícito lo acotan.

## Risks / Trade-offs

- **Sin límite por IP**: una persona con muchas cuentas podría multiplicar los intentos. Cada cuenta exige verificar un email, y el espacio de códigos es enorme; riesgo aceptado. C-26 (hardening) puede sumar captcha o límite en el gateway.
- **El canje automático depende de que la app lo pida**: si la persona nunca abre la app del gimnasio, la invitación queda pendiente. Es lo esperable (sin app no hay uso).

## Migration Plan

1. Tests pgTAP en rojo: canje válido, códigos rechazados, idempotencia, reactivación, email atado, canje por email, límite de intentos, cadena suspendida, carrera por el último uso y RLS de `intento_canje`.
2. Migración `20261203120000_canje_de_invitaciones.sql`: enum `origen_sede` + `invitacion`, tabla `intento_canje` con RLS, `canjear_invitacion` y `canjear_invitaciones_por_email`.
3. Seed: invitaciones de ejemplo vigentes, vencida, agotada, revocada y atada a un email ficticio.
4. App: `codigoDesdeQr`, `mensajeDeCanje`, servicio de canje con tests; pantallas según el mockup.
5. Web: `/invitacion/[codigo]`.
6. KB (Flujo 1 y RN-AU) y `CHANGES.md` (alcance de C-07 y C-08).

**Rollback**: revertir la rama; la migración solo agrega objetos (no modifica datos existentes).

## Open Questions

Resueltas por el usuario el 2026-12-01:

1. **Mails de invitación a C-08**: aprobado. C-07 solo canjea; el servicio de mails con la marca del gimnasio pasa a C-08.
2. **Código de otro gimnasio**: no se informa aparte; se rechaza como inexistente (D2).
3. **RPC en lugar de Edge Function** (D1), con límite por usuario en lugar de por IP: aprobado.

Agregados del usuario el 2026-12-01: código de mostrador temporal para admins (D9) y botón de QR junto al campo del código.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-01 (política `system-and-mockups`; pantallas nuevas en la app y en la web)
- Mockups: `openspec/changes/c-07-invitaciones-canje-alta/mockups/`
- Plan (proposal, design y specs): approved (2026-12-01, by user)
- Approval: approved (2026-12-01, by user)
- Preview: rendered (2026-12-01, `mockups/previews/`: escritorio 1440 oscuro Cadena Norte y claro Cadena Sur; móvil 390 oscuro, sin scroll horizontal)
- Visual verify: passed with minor differences (2026-12-01, contra Supabase local: app en la web de Expo a 390 × 844 y landing a 1440 × 900 y 390 × 844, mockups/verify/; sin errores de consola)
- Pantallas:
  - app (socio): canjear código con el botón de escanear junto al campo (vacío, con error, cargando), escanear QR, permiso de cámara denegado, "Todavía no sos parte" con el botón activo;
  - app (admin): fila "Generar código de invitación" en Perfil, elección de sede y pantalla del código de mostrador con el QR;
  - web: `/invitacion/[codigo]`.

#### Diferencias encontradas en la verificación

| Prioridad | Pantalla | Esperado (mockup) | Observado | Decisión |
|---|---|---|---|---|
| minor | Escáner de QR (app) | Cámara con marco | No se verificó en la web de Expo (la cámara del navegador de pruebas no está disponible) | Cubierto con tests (cámara simulada, permiso denegado); la prueba con cámara real queda para el development build |
| minor | Código de mostrador | QR ilustrativo | QR real generado a partir del código | Mejor que el mockup: se puede escanear |
| minor | Landing web | Botones de tienda "(TBD)" | "(próximamente)" | Texto para el público; los enlaces reales llegan en C-49 |

Verificado de punta a punta contra Supabase local (Mailpit para los códigos de email):
- sin cuenta: código en la bienvenida → registro con el aviso → verificación → pestañas como socia de la sede Centro (origen `invitacion`, un uso descontado);
- con sesión sin membresía: vencido, agotado, de otro gimnasio y revocado muestran el mensaje esperado;
- canje automático por email: `nueva.socia@ejemplo.test` se registra y entra directo a las pestañas;
- código de mostrador: la admin lo abre desde Perfil, dos personas lo canjean, se cierra y el tercer canje da `INVITACION_INEXISTENTE`;
- carrera por el último uso: 7 vueltas con dos conexiones simultáneas, siempre entra una sola;
- landing `/invitacion/CNTRA226`: sin errores de consola y sin pedidos a la base.

Hallazgo corregido: el servicio de autenticación importaba Google Sign-In al cargarse, y ese módulo nativo no existe en Expo Go ni en los tests: cualquier pantalla que lo usara (registro, ingreso) se caía. Ahora se carga solo al tocar "Continuar con Google".
