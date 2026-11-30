# Tasks

> Rama: `change/c-03-shared-domain-package`. Governance MEDIO (checkpoints). Sin mockup (no UI).
> TDD (regla dura 8): en cada tarea de cálculo, primero el test con los escenarios del spec (en rojo) y después la implementación (en verde).

## 1. Base del paquete

- [x] 1.1 Agregar `zod` a `@app/shared`, crear el helper `redondear` y el tipo `Resultado<T, C>` con sus tests (flotantes como 0,1 + 0,2 y redondeo a 0 y 1 decimal); verificar con `pnpm --filter @app/shared test` en verde
- [x] 1.2 Crear `dominio/` con todos los enums (ids `snake_case` iguales a `04_modelo_de_datos.md`) y `etiquetas.es-AR.ts`, con un test que verifique 8 tipos de ejercicio, las listas de RN-EJ-02 y que cada id tenga etiqueta; verificar tests en verde

## 2. Métricas de entrenamiento (spec `metricas-de-entrenamiento`)

- [x] 2.1 Volumen: tests de los escenarios "Series que cuentan", "Volumen de series con peso" y "Volumen de ejercicios con peso corporal" (incluida la exclusión informada sin peso corporal) y después la implementación; verificar en verde
- [x] 2.2 1RM estimado (Epley, 1 rep = peso, tope de 12, mejor 1RM): tests de los escenarios y después la implementación; verificar en verde
- [x] 2.3 Distribución muscular (1 / 0,5): tests de los escenarios y después la implementación; verificar en verde
- [x] 2.4 Racha semanal con zona horaria y fecha actual como parámetro: tests de los 4 escenarios (incluido domingo 23:30 en Buenos Aires) y después la implementación; verificar en verde

## 3. Metas nutricionales (spec `metas-nutricionales`)

- [x] 3.1 Crear `nutricion/parametros.ts` con los valores por defecto (factores de actividad, ajustes por objetivo, g/kg de proteína y % de grasas), comentado con la referencia a SU-10, SU-11 y PA-07; verificar con un test que los valores coinciden con el spec
- [x] 3.2 Edad y metabolismo basal (incluida la constante −78): tests de los escenarios y después la implementación; verificar en verde
- [x] 3.3 Meta calórica, reparto de macros, parámetros alternativos y protección de menores (`DEFICIT_NO_HABILITADO_MENOR`): tests de todos los escenarios y después la implementación; verificar en verde

## 4. Validación y unidades (spec `validacion-de-datos-de-dominio`)

- [x] 4.1 Esquemas Zod de ejercicio personalizado y de serie por tipo (unión discriminada, RPE/RIR excluyentes): tests de los escenarios (validación con la ruta del campo que falla) y después los esquemas; verificar en verde
- [x] 4.2 Esquemas de alimento personalizado, receta (con cálculo por porción) y cuestionario nutricional, más la advertencia del 15 %: tests de los escenarios y después la implementación; verificar en verde
- [x] 4.3 Conversión kg ↔ lb y m ↔ km con redondeo solo de presentación: tests de los escenarios (incluida la ida y vuelta de 135 lb) y después la implementación; verificar en verde
- [x] 4.4 Exportar la API pública desde `src/index.ts` y verificar que web y móvil compilan importándola (`pnpm typecheck` y `pnpm build` en verde)

## 5. Tokens de diseño (spec `tokens-de-diseno`)

- [x] 5.1 Escribir `scripts/generar-tokens.mjs` (parser de `:root` y del tema claro, resolución de `var()`, conversión de rem/px/ms/rgb) con error explícito ante declaraciones que no sabe convertir, y el script `generar` en `@app/ui-tokens`; verificar generando `src/tokens.generated.ts` sin errores
- [x] 5.2 Agregar Vitest a `@app/ui-tokens` con tests de sincronía con el CSS, temas, herencia del claro, valores numéricos y rgba; verificar en verde y que falla si se toca un color del CSS sin regenerar (probar y revertir)
- [x] 5.3 Implementar `tamaniosDeTexto(escala)` y `aplicarMarca(tokens, hex)` con contraste WCAG: tests de los escenarios (acento #ff7a3d, color inválido, #b8f23a y #1d3a8a) y después la implementación; verificar en verde
- [x] 5.4 Documentar en `packages/ui-tokens/README.md` cómo regenerar y cómo usar los tokens en móvil y web; verificar que el comando documentado funciona

## 6. Knowledge base

- [x] 6.1 Actualizar `05_reglas_de_negocio.md` (RN-EN-07 completo y RN-NU-01 con la constante −78), `09_decisiones_y_supuestos.md` (SU-10 y SU-11 aceptados como valores por defecto) y `10_preguntas_abiertas.md` (PA-08 y PA-11 resueltas con fecha); verificar con una relectura que no quedan contradicciones con las specs

## 7. Verificación integral

- [x] 7.1 Correr `pnpm lint && pnpm typecheck && pnpm test && pnpm build` desde la raíz; verificar que todo termina con código 0
- [x] 7.2 Correr `openspec validate c-03-shared-domain-package --strict`; verificar que pasa

## Workflow follow-up

- Commit `feat(c-03): ...` y PR con `gh pr create`, solo cuando el usuario lo pida (reglas 13–16).
- Después del merge: archivar el change y marcar C-03 en `CHANGES.md`.
