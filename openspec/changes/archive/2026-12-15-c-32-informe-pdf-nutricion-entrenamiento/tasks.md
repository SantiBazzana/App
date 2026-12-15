# Tasks

## 0. Aprobaciones

- [x] 0.1 Decisiones D1–D10 aprobadas por el usuario (verificar: registrado en `design.md`)
- [x] 0.2 Mockups de `mockups/` aprobados (verificar: `Approval: approved` en `design.md`)

## 1. Base (test pgTAP primero)

- [x] 1.1 Refactor de `leer_enlace_compartido` a `privado.datos_compartidos` sin cambiar el resultado (los pgTAP de C-31 siguen pasando, `pnpm test:db`)
- [x] 1.2 Tests y RPC `datos_informe` solo para `service_role`: membresía, consentimiento, menor, fecha de nacimiento, rango de 92 días, secciones, cadena suspendida permitida, otra cadena (`pnpm test:db`)
- [x] 1.3 Tests y tabla `privado.pedido_informe` con tope de 5 por hora y purga diaria (`pnpm test:db`)

## 2. Shared

- [x] 2.1 Tests y esquema Zod del pedido (rango de 92 días), promedios semanales, variación de peso y armado del contenido del informe con tope de 60 fotos (`pnpm --filter @app/shared test`)
- [x] 2.2 Política de privacidad versión nueva con el informe; regenerar tipos de la base

## 3. Edge Function

- [x] 3.1 Tests de integración de `generar-informe`: sin sesión, sin consentimiento, rango fuera, sin datos, solo el rango pedido (texto extraído del PDF), sin nutrición, 60 fotos, tope por hora, `no-store` (`pnpm test:funciones`)
- [x] 3.2 `generar-informe` con `pdf-lib`: portada, resumen, peso, comidas con fotos, entrenamientos, pie y caracteres no dibujables; carga con 60 fotos (con fotos de 2 MB corta por CPU: se agregó el tope de 20 MB)

## 4. Móvil

- [x] 4.1 Tests y pantalla «Informe PDF» (rango, secciones, generar, errores, menor) desde «Compartir con un profesional»; caché y hoja de compartir (`pnpm test`)
- [x] 4.2 Prueba en el teléfono: generar, compartir por WhatsApp y abrir el PDF

## 5. Cierre

- [x] 5.1 `pnpm test`, `test:db`, `test:funciones`, lint y typecheck; comparar app y PDF con los mockups en 390×844 y A4
- [x] 5.2 Actualizar KB (Flujo 5 si se aprueba D2) y el scope en `CHANGES.md` (el `[x]` se marca al archivar)
