# Tasks

> Governance CRÍTICO: no empezar hasta que el usuario apruebe proposal, design y specs. Visual: no empezar las secciones 4 y 5 hasta que el mockup esté aprobado.

## 1. Base (TDD con pgTAP)

- [x] 1.1 Tests pgTAP en rojo: lectura propia y ajena, superadmin, inmutabilidad (sin insert, update ni delete directos), otorgar y retirar con IP y dispositivo, volver a otorgar crea otra fila, consentimiento por cadena, entrenador ve al socio con consentimiento y deja de verlo al retirarlo, menor sin autorización no activa registro nutricional, cadena suspendida
- [x] 1.2 Migración `20261204120000_consentimientos.sql` (D1–D3) hasta verde; verificar `pnpm test:db` y tipos regenerados

## 2. Textos legales

- [x] 2.1 `packages/shared/legal` (D4): términos, privacidad y textos de los consentimientos, con versión y marca de provisorios; tests de que el texto de compartir con el entrenador excluye medidas, fotos y comidas

## 3. Mockups

- [x] 3.1 Mockup del onboarding legal, texto completo, Perfil → Privacidad, Nutrición sin consentimiento y bloqueada para menores, y `/terminos` y `/privacidad`, renderizado a 390 × 844 y 1440 × 900 con capturas en `mockups/previews/`; registrar la aprobación del usuario en `design.md`

## 4. App (después del mockup aprobado)

- [x] 4.1 Servicio de consentimientos y `legalAlDia` en `CadenaDeLaApp`, estado `onboarding-legal` en `pantallaSegun`, con tests
- [x] 4.2 Onboarding, texto legal, Privacidad y estados de Nutrición según el mockup; verificar con tests de cada escenario de `consentimientos`
- [x] 4.3 Verificar contra Supabase local: onboarding, otorgar y retirar "compartir con el entrenador" y comprobar lo que ve el entrenador, menor bloqueado

## 5. Panel web (después del mockup aprobado)

- [x] 5.1 `/terminos` y `/privacidad` desde `@app/shared`; verificar sin sesión

## 6. Documentación y verificación

- [x] 6.1 KB (RN-CO, modelo de datos `consentimiento` con `gimnasio_id`) y `CHANGES.md` (alcance de C-06 y C-52 `autorizacion-tutor` nuevo, con Resend)
- [x] 6.2 Verificación visual contra el mockup aprobado (capturas en `mockups/verify/`, registrar `Visual verify`)
- [x] 6.3 `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-06-consentimientos-privacidad-legal --strict` en verde
