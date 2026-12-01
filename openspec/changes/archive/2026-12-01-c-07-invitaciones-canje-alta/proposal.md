# Proposal

## Why

Desde C-05 una persona puede crear su cuenta, pero queda en "Todavía no sos parte de <gimnasio>": no hay forma de convertirse en socia. El alta al gimnasio es por invitación (RN-AU-02) y C-02 ya permite crear invitaciones; falta **canjearlas**. Con esto se cierra el circuito "me registro → pongo el código o escaneo el QR → ya soy socio de mi gimnasio", que es lo que el gimnasio necesita para empezar a sumar socios reales (C-08 suma la carga masiva).

## What Changes

- **Canje de una invitación (base, CRÍTICO)** con una RPC transaccional, `canjear_invitacion(codigo, slug de la cadena de la app)`:
  - valida que exista, no esté vencida, revocada ni agotada, y que sea de la cadena de la app (DD-13; si es de otra, se informa como inexistente);
  - crea la membresía con el rol de la invitación (o reactiva una dada de baja), suma su sede y descuenta un uso, todo en una transacción con bloqueo de fila (dos canjes simultáneos por el último uso: entra uno solo);
  - si la persona ya es miembro con ese rol, no hace nada y responde que ya es parte (idempotente);
  - las invitaciones atadas a un email solo las canjea una cuenta con ese email verificado;
  - devuelve códigos de error estables para la app.
- **Canje automático por email**: al entrar a la app de su gimnasio, una persona con invitaciones individuales pendientes para su email verificado, de esa cadena, queda como socia sin escribir el código.
- **Límite de intentos fallidos por usuario** (con registro de intentos en la base) para que no se puedan probar códigos al azar.
- **Origen de la sede `invitacion`** para distinguir las sedes sumadas al canjear.
- **App móvil**:
  - "Tengo un código de invitación" se activa en la bienvenida y en "Todavía no sos parte de…";
  - ingreso del código con un botón de QR al lado para escanearlo con la cámara;
  - sin sesión, el código queda guardado y se canjea solo al terminar de registrarse o ingresar;
  - errores claros (vencido, agotado, inexistente) y, al canjear, la app pasa a las pestañas con la marca del gimnasio.
- **Código de mostrador para admins** (pedido del usuario): desde Perfil, el Jefe de Administradores y los admins de sede generan un código de socio con usos ilimitados para una sede, que se muestra como QR mientras la ventana está abierta y deja de funcionar al cerrarla (o a los 15 minutos si la app se cierra de golpe). Así se suman varias personas a la vez en la recepción sin generar un código por persona.
- **Panel web**: landing pública `/invitacion/[codigo]` que explica cómo sumarse y lleva a la app.

## Capabilities

### New Capabilities
- `canje-de-invitaciones`: canje de un código o QR en la app del gimnasio, canje automático por email, validaciones, idempotencia, concurrencia y límite de intentos.

### Modified Capabilities
- `invitaciones-a-la-cadena`: la invitación atada a un email pasa de "validar en C-07" a una regla concreta (solo la canjea la cuenta con ese email verificado), y se agregan el código de mostrador temporal y la landing pública.
- `app-de-la-cadena`: "Todavía no sos parte de…" ofrece canjear un código.

## Impact

- **Base**: migración nueva (RPC de canje, canje por email, registro de intentos con RLS, valor nuevo del enum de origen de sede, usos ilimitados y RPC del código de mostrador) y tests pgTAP, incluida la carrera por el último uso.
- **App móvil**: pantallas de código y de escáner, y la del código de mostrador para admins; `expo-camera` (permiso de cámara con texto en español), `expo-keep-awake` y una librería de QR; recarga de la membresía después del canje.
- **Panel web**: página pública `/invitacion/[codigo]`.
- **Governance CRÍTICO** (alta en la cadena, RLS): no se escribe código hasta que el usuario apruebe este plan. Es **visual**: después del plan va el mockup.
- **Cambio de alcance respecto de `CHANGES.md`**:
  - la validación vive en una RPC de la base en lugar de una Edge Function (ver design D1);
  - el servicio de mails con la marca del gimnasio pasa a C-08, que es donde se mandan las invitaciones (ver Open Questions).
