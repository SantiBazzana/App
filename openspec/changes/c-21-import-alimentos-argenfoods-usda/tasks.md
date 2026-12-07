# Tasks

> Governance MEDIO: implementar con checkpoints. Sin UI (Decision: no). Plan aprobado (2026-12-07, by user) con el ajuste: sin ARGENFOODS y platos desde recetas publicadas.

## 1. Base (TDD con pgTAP)

- [x] 1.1 Tests pgTAP en rojo: `sinonimos` (límites y check), `importar_alimentos` solo para service role (socio, superadmin y anónimo rechazados), fuentes permitidas y referencia obligatoria, inserción, segunda carga sin duplicados, valor corregido, verificado y baja intactos, porciones agregadas y actualizadas sin borrar, snapshot de un ítem registrado intacto
- [x] 1.2 Migración (D4, D5) hasta verde; `pnpm test:db` completo y `pnpm db:types`

## 2. Dominio compartido (TDD con Vitest)

- [x] 2.1 `alimentoImportadoSchema` y control de margen kcal–macros con excepciones (D6)
- [x] 2.2 Lector de USDA: lista elegida + `food.csv`, `nutrient.csv` y `food_nutrient.csv` → valores por 100 g (ids de nutrientes leídos de `nutrient.csv`), con fixture mínimo ficticio
- [x] 2.3 Cálculo de platos con merma de cocción reusando `calcularRecetaPorPorcion` (D2)

## 3. Comando

- [x] 3.1 `tools/importar-alimentos.ts` con `preparar-usda` y `cargar` (USDA y platos), lotes de 500 y resumen de conteos; comando en `package.json`
- [x] 3.2 Prueba de integración contra la base local: carga dos veces sin duplicar

## 4. Datos

- [x] 4.1 Bajar Foundation Foods y SR Legacy en CSV de fdc.nal.usda.gov (pedir permiso antes; no se versionan)
- [x] 4.2 Lista elegida de 400 a 600 alimentos con nombre en español rioplatense, categoría, sinónimos y porciones; generar `valores.json`
- [x] 4.3 Buscar una receta publicada por cada una de las 40 a 60 comidas típicas y cargar sus ingredientes en gramos, enlace, fecha de consulta, peso final (factor de rendimiento documentado) y porciones; `excepciones-margen.json` con motivo
- [x] 4.4 Tests del catálogo versionado (D6) en verde

## 5. Documentación y verificación

- [x] 5.1 `data/importadores/README.md` (guía de nombres, cómo se eligen y citan las recetas, cómo cargar), `.gitignore`, KB (`04_modelo_de_datos.md` sinónimos, PA-16 sin tabla y licencia de USDA en `10_preguntas_abiertas.md`) y `CHANGES.md`
- [x] 5.2 Verificar contra Supabase local: `db:reset`, cargar dos veces, conteos por fuente y categoría, y consultas de ejemplo sin acentos ("palta", "aguacate", "milanesa")
- [x] 5.3 `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-21-import-alimentos-argenfoods-usda --strict` en verde
