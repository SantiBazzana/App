# Tasks

## 0. Aprobaciones

- [x] 0.1 Decisiones D1–D8 aprobadas por el usuario
- [x] 0.2 Mockups de `mockups/` aprobados y registrados en `design.md`

## 1. Base (test pgTAP primero)

- [x] 1.1 Tests: acceso cruzado entre cadenas y roles a las dos tablas nuevas; fecha de nacimiento fija; nutrición sin fecha rechazada
- [x] 1.2 Migración: tablas con RLS, trigger de la fecha, `otorgar_consentimiento` exige fecha para nutrición
- [x] 1.3 Tests y RPC del pedido por email: menor, email propio, límite, anulación del anterior
- [x] 1.4 Tests y RPC de la respuesta del tutor y de la revocación: vencido, usado, doble respuesta
- [x] 1.5 Tests y RPC de recepción: admin de otra sede, entrenador, el propio menor, código vencido, intentos
- [x] 1.6 Tests y cambios en exportación, borrado de cuenta y limpieza a 30 días

## 2. Shared

- [x] 2.1 Tests y plantillas de mail (pedido y confirmación), textos legales con versión nueva, esquemas Zod; regenerar tipos

## 3. Web

- [x] 3.1 Ruta `POST /api/tutor/pedido` con test de integración (sesión inválida, sin mail configurado)
- [x] 3.2 Página pública `/autorizar/<token>` (autorizar, no autorizar, revocar, enlace inválido)
- [x] 3.3 Panel: validar código en recepción y revocar, desde Socios
- [x] 3.4 e2e Playwright de las dos vías

## 4. Móvil

- [x] 4.1 Tests y pantalla "Pedir autorización" (email, pendiente, código con QR)
- [ ] 4.2 Nutrición, Privacidad y carga de la fecha de nacimiento; `EXPO_PUBLIC_SITIO_URL` en `.env.example` y `eas.json` (hecho salvo la línea de `.env.example`, que el agente no puede leer ni editar; en EAS la variable se carga en el entorno, no en `eas.json`)

## 5. Cierre

- [x] 5.1 `pnpm test`, `test:db`, lint y typecheck; comparar con los mockups
- [ ] 5.2 Actualizar KB (modelo, RN-AU-04, PA-09) y marcar en `CHANGES.md` (KB hecha; `CHANGES.md` se marca al archivar)
