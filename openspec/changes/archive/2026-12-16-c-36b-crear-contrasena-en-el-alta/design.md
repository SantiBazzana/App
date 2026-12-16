## Context

El mail de alta (equipo y Jefe inicial) lleva a `/recuperar-clave?email=…`, y la pantalla y el mail del código
hablan de «recuperar»/«cambiar» una contraseña que la persona nunca tuvo. Auth: gobernanza CRÍTICA
(plan, textos y mockup aprobados por el usuario el 2026-12-16).

## Decisions

1. `urlCrearContrasena` agrega `alta=1` a la URL. La pantalla elige los textos solo por ese parámetro:
   no consulta la cuenta, así que no revela si un email existe. El link «Olvidé mi contraseña» no lo lleva.
2. No cambian las llamadas de auth (`resetPasswordForEmail`, `verifyOtp`, `updateUser`) ni las rutas.
3. La plantilla `recuperacion.html` y su asunto quedan neutros («crear o cambiar»), sin condicionales.
4. La app móvil no cambia. En Supabase Cloud, la plantilla «Reset password» se actualiza a mano.

Riesgo aceptado: los mails de alta ya enviados (sin `alta=1`) siguen mostrando «Recuperá».

## UI Mockups

- Design system revision: 1
- Decision: yes (2026-12-16)
- Mockups: mockups/ (index.html; referencia: apps/web/src/app/globals.css)
- Approval: approved (2026-12-16, by user)
- Preview: rendered (2026-12-16, mockups/previews/)
- Visual verify: passed (2026-12-16, mockups/verify/)
