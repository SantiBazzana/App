# Tasks

## 0. Aprobaciones

- [x] 0.1 Decisiones D1–D13, P1 y P2 aprobadas por el usuario (verificar: registrado en `design.md`)
- [x] 0.2 Mockups de `mockups/` aprobados (verificar: `Approval: approved` en `design.md`)

## 1. Base (test pgTAP primero)

- [x] 1.1 Migración de enums y revisión de todos los usos de `rol_membresia` (`pnpm test:db`)
- [x] 1.2 Tests y cambios de equipo: sumar, listar y quitar nutricionistas por sede y alcance (`pnpm test:db`)
- [x] 1.3 Tests y tabla `vinculo_nutricionista` con RLS, `vinculo_valido`, elegir, dejar de compartir y cortes por consentimiento, tutor, baja y rol; cruce entre cadenas, sedes y roles (`pnpm test:db`)
- [x] 1.4 Tests y RPC de lectura: mis socios, ficha y diario de 90 días sin nota, hora ni foto; registro de aperturas (`pnpm test:db`)
- [x] 1.5 Tests y tablas `dieta` y `dieta_item` con RLS; guardar, publicar, quitar, versión, límites y valores congelados (`pnpm test:db`)
- [x] 1.6 Tests y metas del nutricionista, con el bloqueo de déficit en menores (`pnpm test:db`)
- [x] 1.7 Tests y avisos, exportación, borrado de cuenta y baja de cadena (`pnpm test:db`)

## 2. Shared

- [x] 2.1 Tests, esquemas Zod de la dieta, totales por comida y día, comida que sigue según la hora, textos legales y tipos regenerados (`pnpm --filter @app/shared test`)

## 3. Web

- [x] 3.1 Rol en el panel, secciones, guardas e Inicio del nutricionista (`pnpm test`)
- [x] 3.2 Equipo: grupo, alta y baja (`pnpm test`)
- [x] 3.3 Nutrición: lista de socios y ficha con diario y metas (`pnpm test`)
- [x] 3.4 Armador de dietas: buscar alimento, ítem libre, copiar día, borrador, publicar y quitar (`pnpm test`)
- [x] 3.5 e2e Playwright: sumar nutricionista, elegir, publicar dieta, cortar y perder el acceso (`pnpm --filter @app/e2e test:e2e:panel`)

## 4. Móvil

- [x] 4.1 Tests y pantallas para elegir nutricionista, consentimiento y Mi nutricionista (`pnpm test`)
- [x] 4.2 Tests, tarjeta en Nutrición, pantalla Mi dieta y copia sin conexión (`pnpm test`)
- [x] 4.3 Avisos en la bandeja y push (`pnpm test`)

## 5. Cierre

- [x] 5.1 Suite completa, lint y typecheck; comparar con los mockups en 390×844 y 1440×900
- [x] 5.2 Actualizar KB (roles, matriz, modelo, reglas, flujos, PA-21) y `CHANGES.md`, con C-55b como change aparte
- [ ] 5.3 Prueba en teléfono con el usuario
