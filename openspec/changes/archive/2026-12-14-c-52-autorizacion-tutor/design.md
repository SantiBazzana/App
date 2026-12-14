# Design

## Context

- `perfil_cadena.tutor_autorizado_en` y el tipo `autorizacion_tutor` existen desde C-02/C-06; `otorgar_consentimiento` ya exige la autorización a menores.
- `perfil_cadena` tiene `grant update (fecha_nacimiento)` para el propio socio: el bloqueo se puede saltar.
- Los mails (Resend/Mailpit) se mandan desde el servidor web con `@app/shared/mails`.
- Governance **CRÍTICO**: nada de código hasta que el usuario apruebe las decisiones de abajo y los mockups.

## Goals / Non-Goals

**Goals:** dos vías de autorización, revocación, cerrar los atajos por fecha de nacimiento.
**Non-Goals:** verificación de identidad, imagen de la firma, déficit (C-33), edad mínima.

## Decisions

Todas **aprobadas por el usuario el 2026-12-14**. El tutor no necesita ser socio ni tener cuenta.

- **D1 El mail lo manda una ruta del servidor web** (`POST /api/tutor/pedido`, sesión del socio por Bearer). El token lo genera el servidor y el pedido por email solo lo puede crear `service_role`: si lo creara el socio, conocería el token y se autorizaría solo. Reutiliza Resend, marca y URL del sitio. Alternativa: Edge Function; obliga a adaptar `shared/mails` a Deno y a duplicar secretos. Costo: la app necesita `EXPO_PUBLIC_SITIO_URL`.
- **D2 Fecha de nacimiento fija una vez cargada** (trigger que frena los cambios del usuario, `authenticated` y `anon`) y obligatoria para nutrición. Un error de carga lo corrige el soporte de la plataforma. Alternativa: dejarla editable y revocar al cambiarla; sigue siendo saltable.
- **D3 Datos del tutor: nombre, vínculo y email.** Sin DNI. El email se borra del pedido vencido sin respuesta a los 30 días.
- **D4 Enlace de 72 horas, 3 envíos por día; código de recepción de 30 minutos** (8 caracteres, mismo alfabeto que las invitaciones), con límite de intentos fallidos como `intento_canje`.
- **D5 Revocan el tutor (enlace) y el gimnasio (a pedido suyo).** Retira `autorizacion_tutor`, `registro_nutricional` y `fotos_ia` y vacía `tutor_autorizado_en`. No borra comidas.
- **D6 Validan en recepción Jefe de Administradores y admin de una sede del socio.** No el entrenador; no el superadmin.
- **D7 El papel firmado lo guarda el gimnasio**; el sistema registra quién validó, sede y fecha.
- **D8 El socio activa el consentimiento después**: la autorización no lo otorga.

Modelo: `pedido_autorizacion_tutor` (vía, `token_hash` o `codigo_hash`, email, vence, usado, anulado) y `autorizacion_tutor` (usuario, cadena, vía, tutor_nombre, vínculo, validada_por, sede, otorgada_en, revocada_en, `revocacion_token_hash`). Ambas con RLS forzada y sin permisos para `anon`/`authenticated`: todo por RPC `security definer`; las de la página pública solo para `service_role`. Token de 32 bytes aleatorios; se guarda SHA-256. Autorizar es una sola transacción con `for update`.

## Risks / Trade-offs

- [El menor usa un segundo email suyo] → no se puede impedir sin verificar identidad. Queda la declaración, IP y dispositivo en el historial. **Validar con legal (C-49).**
- [Fecha falsa en el registro] → fuera de alcance; D2 solo impide cambiarla después.
- [Mail usado para molestar a terceros] → límite de envíos y mail sin texto libre del menor.
- [El admin se entera de que el socio es menor] → solo cuando el socio le muestra el código; declarado en la política.

## Migration Plan

Migración aditiva más el trigger de la fecha. Los perfiles sin fecha que ya tengan el consentimiento lo conservan; se les pide la fecha al volver a otorgarlo. Vuelta atrás: quitar trigger, tablas y RPC.

## UI Mockups

- Design system revision: 1
- Visual verify: passed (2026-12-14): capturas 01–06 (app web, 390×844) y 08–14 (panel y página del tutor) en `mockups/verify/`; el mail (7) se verificó por contenido. Diferencias menores: las pantallas de la app usan «‹ Nutrición» como el resto, y el detalle del mockup 14 es un diálogo desde la lista de Socios porque las administradoras no tienen ficha del socio.
- Decision: yes (2026-12-14)
- Mockups: `mockups/`
- Approval: approved (2026-12-14, by user)
- Preview: rendered (2026-12-14, `mockups/previews/`)
