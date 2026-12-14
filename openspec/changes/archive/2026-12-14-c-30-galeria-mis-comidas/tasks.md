# Tasks

Requisito previo: mockups aprobados (`design.md`, UI Mockups). Criterio de aceptación visual: `mockups/index.html` y `mockups/previews/`.

## 1. Dominio y permisos

- [x] 1.1 En `packages/shared`, con test primero: rangos del filtro (7 y 30 días contando hoy, rango propio, fechas inválidas, futuras o al revés) y esquema Zod de hora y nota (≤ 500, vacío es `null`). Verificar con `pnpm --filter @app/shared test`.
- [x] 1.2 pgTAP: el titular actualiza `hora_local` y `nota` y borra su foto sin perder la comida; otro socio, el entrenador, el admin de sede y otra cadena no pueden; sin `registro_nutricional` no hay acceso. Reutilizar lo ya cubierto en 320 y 592. Verificar con `pnpm test:db`.

## 2. Datos en la app

- [x] 2.1 `lib/galeria-comidas.ts` con test primero: consulta paginada con filtros, agrupado por día sin repetidos ni días partidos, totales y hora mostrada (D1 a D4). Verificar con los tests de Jest.
- [x] 2.2 Hooks de la galería, el detalle, guardar hora y nota, y borrar la foto (D5, D6), con invalidación desde el diario y desde la confirmación de C-29. Verificar con tests que una comida nueva o editada aparece al volver.
- [x] 2.3 URLs firmadas por página con renovación y un solo reintento (D7). Verificar con un test que una URL vencida se vuelve a pedir.

## 3. Pantallas

- [x] 3.1 Acceso "Mis comidas" en Nutrición y ruta protegida por el consentimiento (mockup 1). Verificar con test de la ruta sin consentimiento.
- [x] 3.2 Grilla por día con filtros y estados: con y sin foto, sin resultados, vacía, sin conexión y error (mockups 2 a 4 y 9 a 11). Verificar con tests de filtros combinados y comida sin foto.
- [x] 3.3 Detalle, hoja de hora y nota, y borrado de la foto con confirmación (mockups 5 a 8 y 12). Verificar con tests de hora inválida, guardado fallido y borrado.
- [x] 3.4 Textos en `i18n/es-AR.ts`, etiquetas de accesibilidad y texto grande a una columna. Verificar con el test de i18n y a tamaño 1,3.

## 4. Cierre

- [x] 4.1 `pnpm lint`, `pnpm typecheck` y todos los tests en verde; `openspec validate c-30-galeria-mis-comidas --strict` sin errores.
  - 2026-12-14: lint, typecheck, unit tests, integración y validate en verde. `test:db`: 610 pasa; 340, 350, 440, 470, 485 y 540 fallan en la base local por datos de corridas anteriores (no hay migraciones en este change). Falta correrlo sobre una base limpia (CI).
  - 2026-12-14: en CI (PR #86, base limpia) los tests pgTAP pasaron. El test de integración de la galería falló porque la IA de la cadena estaba apagada; corregido en `919c63d` y verificado en local con la IA apagada.
- [x] 4.2 Comparar cada pantalla con su mockup a 390×844 y 1440×900, guardar capturas en `mockups/verify/` y completar `Visual verify` en `design.md`.
- [x] 4.3 Actualizar `knowledge-base/06_funcionalidades.md` (US-061) y la descripción de `registro_comida` en `04_modelo_de_datos.md`; verificar que coinciden con lo implementado.

## Workflow follow-up

- Prueba manual en un teléfono: galería con varias fotos y vuelta a la app después de 10 minutos.
- Archivar y marcar C-30 en `CHANGES.md` cuando el usuario lo pida.
