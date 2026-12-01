# Tasks

> Governance CRÍTICO: no empezar hasta que el usuario apruebe proposal, design y specs. Visual: no empezar las secciones 4 y 5 hasta que el mockup esté aprobado.

## 1. Base (TDD con pgTAP)

- [x] 1.1 Tests pgTAP en rojo: canje válido con sede, códigos rechazados (inexistente, revocado, vencido, agotado, de otro gimnasio), idempotencia, reactivación de una membresía de baja, invitación atada a email (cuenta correcta e incorrecta), canje automático por email, límite de intentos, cadena suspendida y RLS de `intento_canje`
- [x] 1.2 Migración `20261203120000_canje_de_invitaciones.sql` (D1–D6) hasta verde; verificar con `pnpm test:db` y tipos regenerados
- [x] 1.3 Carrera por el último uso (D3) con dos conexiones simultáneas contra la base local; verificar que entra una sola
- [x] 1.5 Código de mostrador (D9): tests pgTAP en rojo (abrir, renovar, cerrar, canje de varias personas, canje después de cerrar, vencimiento, permisos de jefe, admin de sede, entrenador y socio) y migración hasta verde
- [x] 1.4 Seed con invitaciones de ejemplo (vigente, vencida, agotada, revocada y atada a un email ficticio); verificar `pnpm db:reset`

## 2. Mockups

- [x] 2.1 Mockup de canjear código con botón de QR (vacío, error, cargando), escanear QR, código de mostrador para admins (fila en Perfil, elección de sede, pantalla con el QR), permiso de cámara denegado, "Todavía no sos parte" con el botón activo y `/invitacion/[codigo]`, renderizado a 390 × 844 y 1440 × 900 con capturas en `mockups/previews/`; registrar la aprobación del usuario en `design.md`

## 3. Lógica de la app (sin UI)

- [x] 3.1 `codigoDesdeQr` y normalización del código, `mensajeDeCanje` y servicio de canje (código, por email, pendiente sin sesión) con tests usando dobles de Supabase

## 4. App móvil (después del mockup aprobado)

- [x] 4.1 Pantallas de canje y escáner (`expo-camera`, permiso en español), botón activo en la bienvenida y en "Todavía no sos parte", canje pendiente al iniciar sesión y canje automático por email; verificar con tests de cada escenario de `canje-de-invitaciones`
- [x] 4.3 Código de mostrador en la app (D9): fila en Perfil solo para Jefe y admins de sede, elección de sede, QR, pantalla encendida, renovación y cierre al salir; verificar con tests y contra la base local (dos personas canjean, se cierra, el tercer canje falla)
- [x] 4.2 Verificar contra Supabase local: registro → código → pestañas; código vencido, agotado y de otro gimnasio; invitación por email canjeada sola

## 5. Panel web (después del mockup aprobado)

- [x] 5.1 `/invitacion/[codigo]` según el mockup; verificar que se ve sin sesión y que no consulta la base

## 6. Documentación y verificación

- [x] 6.1 KB (Flujo 1, RN-AU-02/03/06: RPC en lugar de Edge Function, límite por usuario) y `CHANGES.md` (alcance de C-07 y servicio de mails a C-08)
- [x] 6.2 Verificación visual contra el mockup aprobado (capturas en `mockups/verify/`, registrar `Visual verify`)
- [x] 6.3 `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-07-invitaciones-canje-alta --strict` en verde
