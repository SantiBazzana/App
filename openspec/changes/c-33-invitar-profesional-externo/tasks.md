# Tasks

## 0. Aprobaciones

- [x] 0.1 Decisiones D1–D14 y Q1–Q2 (con las recomendaciones) aprobadas por el usuario el 2026-12-15 (verificar: registrado en `design.md`)
- [x] 0.2 Mockups de `mockups/` aprobados (verificar: `Approval: approved` en `design.md`)

## 1. Base (test pgTAP primero)

- [x] 1.1 Tests y migración de `invitacion_profesional` y `acceso_profesional` con RLS: cruce entre cadenas, socios y roles; admin, jefe y superadmin sin filas (`pnpm test:db`)
- [x] 1.2 Tests y RPC invitar, reenviar, cancelar: consentimiento, menor, secciones, máximo 3, mismo profesional, bloqueo de simultáneos (`pnpm test:db`)
- [x] 1.3 Tests y RPC aceptar: email distinto, vencida, usada, revocada; membresía `profesional` sin sedes, una por cadena (`pnpm test:db`)
- [x] 1.4 Tests y RPC renovar, cambiar alcance y revocar (con cadena suspendida y sin consentimiento) (`pnpm test:db`)
- [x] 1.5 Tests y RPC de lectura del diario: alcance exacto, `historial_desde`, vencido, revocado, baja, tutor, secciones por consentimiento, sin notas ni hora, sin fotos de progreso de menores (`pnpm test:db`)
- [x] 1.6 Tests y cambios de metas: `guardar_meta_profesional`, origen y autoría, sin permiso, otra cadena, suspendida; déficit de menores y su pérdida (`pnpm test:db`)
- [x] 1.7 Tests y cambios en retiro de consentimientos, revocación del tutor, baja, exportación, borrado de cuenta (`pnpm test:db`; el vencimiento se evalúa en cada lectura, no hay job diario)

## 2. Shared

- [x] 2.1 Tests, esquemas Zod del alcance, la invitación y la respuesta del diario; textos del mail; política de privacidad nueva; regenerar tipos (`pnpm --filter @app/shared test`)

## 3. Edge Function

- [x] 3.1 Hecho como ruta de servidor de la web, no Edge Function (D13): `POST /api/profesional/invitar` crea la identidad con service role, manda el mail y deja «sin enviar» si falla (`pnpm test`, integración en `apps/web`)

## 4. Web

- [x] 4.1 Entrada `/profesional` con código por email, aceptar invitación y reglas de ruta en el proxy; test de integración (`pnpm test`)
- [x] 4.2 Lista de socios y diario por secciones, fotos firmadas de 10 minutos, estados de vencido y revocado; test de integración (`pnpm test`)
- [x] 4.3 Edición de metas y habilitar déficit en menores, solo con permiso; test de integración (`pnpm test`)
- [x] 4.4 e2e Playwright (`e2e/panel/profesional-invitado.spec.ts`, `pnpm --filter @app/e2e test:e2e:panel`): invitar, aceptar con código, ver, editar metas, aviso al socio, revocar y recargar

## 5. Móvil

- [x] 5.1 Tests y pantallas «Mis profesionales», invitar, pendientes, renovar y revocar; entrada en Perfil → Privacidad (`pnpm test`)
- [x] 5.2 Aviso dentro de la app y push por cambio de metas del profesional; marca «de tu profesional» en Nutrición (`pnpm test`)

## 6. Cierre

- [x] 6.1 `pnpm test`, `test:db`, lint y typecheck; comparar con los mockups en 390×844 y 1440×900
- [x] 6.2 Actualizar KB (modelo de datos, RN-CO-06, RN-PR-06 y nota de C-34, Flujo 5, matriz de roles) y marcar en `CHANGES.md`
