# Tasks

> Acceptance visual: el mockup aprobado en `mockups/` (ver `design.md`, UI Mockups).

## 1. CSV en `@app/shared` (TDD)

- [x] 1.1 Tests y `historialACsv`: filas = series, encabezados según la unidad, lb con `mostrarPeso`, coma decimal, vacíos, comillas y `;`, BOM, fecha local (D3).
- [x] 1.2 Tests y `nombreArchivoHistorial`; exportar desde `src/index.ts`.

## 2. Base (TDD con pgTAP)

- [x] 2.1 `supabase/tests/420_series_para_exportar.test.sql` en rojo con los casos de D6.
- [x] 2.2 Migración con `series_para_exportar` (D1); tests en verde; `pnpm db:types`.

## 3. App: datos

- [x] 3.1 Tests y `seriesLocalesParaExportar` y `combinarHistorial` (D2).
- [x] 3.2 `npx expo install expo-sharing` y `compartir-archivo.ts` (D4).

## 4. App: pantalla

- [x] 4.1 Textos en `es-AR` (encabezados, etiquetas, pantalla y avisos).
- [x] 4.2 Tests de escenarios y pantalla `/exportar-historial`; fila en Perfil (D5), según el mockup aprobado.

## 5. Docs y verificación

- [x] 5.1 CHANGES.md (C-19), KB US-044 y el `design.md` según lo implementado.
- [x] 5.2 Verificación visual contra el mockup (capturas en `mockups/verify/`) y prueba del CSV abierto como planilla.
- [x] 5.3 En verde: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-19-exportar-historial-csv --strict`.
