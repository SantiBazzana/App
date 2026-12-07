# Proposal

## Why

El diario de comidas (C-23) necesita un catálogo de alimentos para que el socio busque lo que comió. Hoy la base (C-20) tiene la estructura pero solo 6 alimentos de prueba del seed. C-21 carga el catálogo global, en español rioplatense y con porciones caseras, con valores trazables a su fuente (RN-AL-01, RN-AL-02).

Decisiones del usuario (2026-12-07):
1. Se carga **USDA**. **ARGENFOODS queda fuera de C-21**: el usuario no puede conseguir la tabla y el sitio no responde (certificado inválido). La fuente sigue en la base y PA-16 queda abierta por si aparece más adelante.
2. De USDA se toma una **lista elegida de 400 a 600 alimentos comunes** con nombre en español, no los ~8.000 en inglés.
3. Se agregan **40 a 60 comidas típicas argentinas** con fuente "plataforma". Cada una toma ingredientes y cantidades de **una receta publicada en internet** (enlace anotado) y sus macros se calculan con esos ingredientes (ajuste del usuario, 2026-12-07).

## What Changes

- **Catálogo USDA elegido** (`data/alimentos/usda/`): una lista versionada con la referencia de USDA (`fdcId`), el nombre en español rioplatense, la categoría, los sinónimos y las porciones caseras (unidad, rodaja, cucharada, taza, plato, presa…). Un paso de preparación toma los valores por 100 g de las descargas oficiales de USDA (Foundation Foods y SR Legacy, no versionadas) y genera un archivo de valores versionado, así la carga no necesita la descarga.
- **Comidas típicas argentinas** (`data/alimentos/platos/`): cada plato con el enlace a la receta publicada de la que salen sus ingredientes y cantidades (no se copia el texto de la receta), los ingredientes del catálogo en gramos y su peso final cocido. Los valores por 100 g se calculan con la función de recetas de `@app/shared` (regla dura 6), no se escriben a mano.
- **Carga idempotente** con `pnpm tools:importar-alimentos`: una función de la base, que solo puede llamar la service role, inserta o actualiza por `(fuente, fuente_ref)` y suma las porciones que falten. Volver a importar no duplica nada, no toca lo que decidió el superadmin (verificado, baja) y nunca borra porciones, porque el historial de comidas las referencia.
- **Sinónimos**: columna nueva `alimento.sinonimos` (por ejemplo "palta / aguacate", "choclo / maíz") para que la búsqueda de C-23 encuentre el alimento con cualquiera de sus nombres.
- **Validación**: esquema Zod en `@app/shared` para cada alimento importado (rangos de C-20, nombre normalizado, porciones con gramos > 0) y control de coherencia kcal–macros (RN-AL-04). Un alimento fuera del margen del 15 % falla el test, salvo que esté en una lista de excepciones con su motivo (por ejemplo, bebidas con alcohol).
- **Tests**: pgTAP de la función de carga; Vitest del lector de USDA, del cálculo de platos y de todo el catálogo versionado (sin duplicados, márgenes, porciones, todas las categorías cubiertas); y una prueba de integración que importa dos veces contra la base local.

## Capabilities

### New Capabilities
- `importacion-de-alimentos`: cómo entran los alimentos globales desde cada fuente (USDA elegido y comidas típicas calculadas desde recetas publicadas), la carga idempotente y la validación de los datos.

### Modified Capabilities
- `alimentos-y-recetas`: requisito nuevo de sinónimos de los alimentos.

## Impact

- **Base**: una migración (columna `sinonimos` e índice para la búsqueda, función `importar_alimentos` solo para la service role) y tests pgTAP. Tipos regenerados.
- **`packages/shared`**: esquema del alimento importado, lector de USDA, cálculo de platos (reusa `calcularRecetaPorPorcion`).
- **`tools/`**: script `importar-alimentos.ts` y su comando en `package.json`. La service role se usa solo ahí (regla dura 2).
- **`data/`**: catálogo elegido, valores generados de USDA y platos típicos.
- **Dependencias**: ninguna nueva.
- **Fuera de alcance**: la búsqueda (C-23), Open Food Facts y código de barras (C-23/C-24), imágenes de alimentos, y ARGENFOODS (sin tabla disponible; PA-16).
- **Riesgo**: la licencia de USDA no figura explícitamente en las páginas de FoodData Central consultadas el 2026-12-07; hay que confirmarla antes del lanzamiento (C-49).
