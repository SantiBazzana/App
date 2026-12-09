# Tasks

## 1. Validación en `@app/shared` (TDD)

- [x] 1.1 Tests y `ejercicioGlobalSchema` y `plantillaGeneralSchema`: clave, textos obligatorios, objetivos con las restricciones de `ejercicio_de_rutina` (D2).
- [x] 1.2 Tests y `revisarBiblioteca`: mínimo 300, claves y nombres sin duplicar (normalizados como la base), cobertura de músculos, equipamientos y tipos, ejercicios de plantilla existentes y objetivos según el tipo (D2).
- [x] 1.3 Exportar desde `src/index.ts`.

## 2. Base (TDD con pgTAP)

- [x] 2.1 `supabase/tests/410_importar_ejercicios.test.sql` en rojo con los casos de D5.
- [x] 2.2 Migración con `importar_ejercicios` e `importar_plantillas` (D3), solo para `service_role`; tests en verde; `pnpm db:types`.

## 3. Comando de carga

- [x] 3.1 `tools/importar-ejercicios.ts` con `revisar` y `cargar`, y el script `tools:importar-ejercicios` (D4).
- [x] 3.2 Prueba de integración que carga dos veces contra la base local (D5).

## 4. Contenido

- [x] 4.1 `data/ejercicios/ejercicios.json` con ≥ 300 ejercicios propios, que incluya los 12 del seed con su clave y nombre (D1, D6).
- [x] 4.2 `data/ejercicios/plantillas.json` con las 6 plantillas generales por clave (D1).
- [x] 4.3 Test de la biblioteca versionada en web (`biblioteca.test.ts`) en verde; `revisar` sin problemas.
- [x] 4.4 Cargar en la base local dos veces y comprobar los conteos y las plantillas en la app.

## 5. Docs y verificación

- [x] 5.1 `data/importadores/README.md`, PA-04 en la KB, CHANGES.md (C-10 y C-49) (D8).
- [x] 5.2 En verde: `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db`, `pnpm --filter web test:integracion` y `openspec validate c-10-seed-biblioteca-ejercicios --strict`.
