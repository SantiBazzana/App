# Tasks

## 0. Aprobaciones

- [x] 0.1 Decisiones D1–D9 aprobadas por el usuario (verificar: registrado en `design.md`)
- [x] 0.2 Mockups de `mockups/` aprobados (verificar: `Approval: approved` en `design.md`)

## 1. Base (test pgTAP primero)

- [x] 1.1 Tests y migración de `enlace_compartido` e `intento_enlace` con RLS: cruce entre cadenas y roles (`pnpm test:db`)
- [x] 1.2 Tests y RPC crear/revocar: consentimiento, menor, rango, secciones, máximo 5 (`pnpm test:db`)
- [x] 1.3 Tests y RPC de lectura: alcance exacto, fuera de rango, vencido, revocado, baja, suspendida, límite de intentos (`pnpm test:db`)
- [x] 1.4 Tests y cambios en retiro de consentimiento, revocación del tutor, exportación y borrado de cuenta (`pnpm test:db`)

## 2. Shared

- [x] 2.1 Tests, esquemas Zod del alcance y de la respuesta, política de privacidad nueva; regenerar tipos (`pnpm --filter @app/shared test`)

## 3. Web

- [x] 3.1 Página `/compartido/<token>` con cabeceras, regla de ruta pública y URLs firmadas; test de integración (`pnpm test`)
- [x] 3.2 e2e Playwright: abrir, revocar y recargar, token inexistente

## 4. Móvil

- [x] 4.1 Tests y pantallas de lista, nuevo enlace, enlace creado y revocar; entrada en Perfil (`pnpm test`)

## 5. Cierre

- [x] 5.1 `pnpm test`, `test:db`, lint y typecheck; comparar con los mockups en 390×844 y 1440×900
- [x] 5.2 Actualizar KB (modelo, Flujo 5) y marcar en `CHANGES.md`
