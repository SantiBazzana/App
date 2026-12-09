# Tasks

> Acceptance visual: el mockup aprobado en `mockups/` (ver `design.md`, UI Mockups).

## 1. Historial en `@app/shared` (TDD)

- [x] 1.1 Tests y `semanaDe`, `mesDe` y `resumenHistorialNutricion`: días sin registro, meta según entreno, semana en curso, mes y período vacío (D5).

## 2. Base (TDD con pgTAP)

- [x] 2.1 `supabase/tests/430_favoritos_copias_historial.test.sql` en rojo con los casos de D8.
- [x] 2.2 Migración: `favorito_nutricion` con RLS, `favoritos_nutricion`, validador de `comida_guardada` con carga rápida, `guardar_comida`, `cargar_comida_guardada`, `copiar_comida`, `copiar_dia`, trigger y limpieza de comidas vacías, y `dias_nutricion` (D1 a D5). Tests en verde; `pnpm db:types`.
- [x] 2.3 Datos del titular: exportar y borrar suman `favorito_nutricion`, y el pgTAP de cobertura la cuenta (D7).

## 3. App: datos

- [x] 3.1 Funciones de `lib` y hooks: favoritos, comidas guardadas, copias e historial, con validación Zod de las respuestas.

## 4. App: pantallas

- [x] 4.1 Textos en `es-AR`.
- [x] 4.2 Agregar: Favoritos y Comidas guardadas (cargar, renombrar y borrar). Estrella en el detalle del alimento y de la receta.
- [x] 4.3 Diario: "Guardar como comida", "Copiar a…" y "Copiar día", con avisos de omitidos y sin conexión.
- [x] 4.4 Historial: Semana y Mes, barras contra la meta, promedios y abrir un día. Fila de acceso en Nutrición.
- [x] 4.5 Tests de pantalla, uno por escenario de las specs.

## 5. Docs y verificación

- [x] 5.1 CHANGES.md (C-53), KB (US-051, US-052, modelo de datos con `favorito_nutricion`) y el `design.md` según lo implementado.
- [x] 5.2 Verificación visual contra el mockup (capturas en `mockups/verify/`).
- [x] 5.3 En verde: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-53-nutricion-favoritos-copias-historial --strict`.
