# Benchmark de modelos de visión (PA-05)

Elige el modelo que analiza las fotos de comida (C-28, design D11). Compara Claude Haiku 5.5, Claude Sonnet 5.5, Gemini 3.6 Flash y GPT-5.4 mini con el mismo prompt y los mismos adaptadores que usa la Edge Function `analizar-foto`.

**Criterio:** gana el más barato que tenga un error medio de kcal de 20 % o menos y 98 % o más de JSON válido después de la corrección. Si dos empatan en costo, gana el de menor latencia p95. Si con el modelo elegido el error en los platos argentinos supera 1,5 veces el de Nutrition5k, se agregan más platos propios antes de cerrar PA-05.

## Qué hay acá

- `manifiesto.csv`: una fila por foto con `archivo,origen,plato,ingredientes,kcal,proteinas,carbohidratos,grasas,sin_comida`. `ingredientes` va como `nombre:gramos;nombre:gramos`.
- `informe-AAAA-MM-DD.md` y `mediciones-AAAA-MM-DD.json`: la salida de cada corrida.
- Las fotos **no** se versionan. Van en la carpeta que indique `BENCHMARK_FOTOS_DIR`, fuera del repo, con la misma ruta que la columna `archivo`.

## 1. Platos de Nutrition5k (40)

```powershell
$env:BENCHMARK_FOTOS_DIR = "C:\benchmark-vision"
pnpm tools:benchmark-vision nutrition5k --cantidad 40
```

El comando baja la planilla de metadatos (unos 2,3 MB) y solo las fotos cenitales de los platos elegidos (alrededor de 400 KB cada una). Las comprime igual que la app y completa las filas `nutrition5k` del manifiesto con los pesos y las kcal del dataset. Las filas `propio` no se tocan.

> Nutrition5k: Thames et al., «Nutrition5k: Towards Automatic Nutritional Understanding of Generic Food», CVPR 2021. Dataset de Google Research bajo licencia CC BY 4.0 (<https://github.com/google-research-datasets/Nutrition5k>). Cada informe repite esta cita.

## 2. Platos argentinos (10 + 2 sin comida)

Los 10 platos de D11 ya figuran en `manifiesto.csv` sin pesos. Para cada uno:

1. Pesá cada ingrediente antes de servir, incluido el aceite o la manteca que usaste para cocinar (en gramos; una cucharada de aceite pesa unos 13 g).
2. Sacale una foto con el celular desde arriba o en diagonal, como lo haría un socio, con luz normal y en el plato de siempre. No hace falta achicarla: el script la comprime como la app.
3. Guardala en `BENCHMARK_FOTOS_DIR` con la ruta de la columna `archivo`, por ejemplo `propio/01-milanesa-pure.jpg`.
4. Completá `ingredientes` y las kcal y los macros de referencia. Calculalos con la base propia: los valores por 100 g del alimento del catálogo multiplicados por los gramos que pesaste, sumando todos los ingredientes.

Para las dos fotos sin comida (`sin_comida = si`) alcanza con la foto: no llevan pesos.

Mientras un plato no tenga kcal, la corrida lo deja afuera y avisa cuántos faltan.

## 3. Correr

Las claves van solo en tu sesión de terminal. Nunca se guardan en el repo ni en `.env` versionados.

```powershell
$env:ANTHROPIC_API_KEY = "..."
$env:GEMINI_API_KEY = "..."
$env:OPENAI_API_KEY = "..."
pnpm tools:benchmark-vision correr --modelos anthropic/claude-haiku-5-5,anthropic/claude-sonnet-5-5,google/gemini-3.6-flash,openai/gpt-5.4-mini
```

**Probar mejoras:** con `--variante porciones` (instrucciones para estimar el tamaño), `--variante razonamiento` (solo OpenAI) o `--variante porciones+razonamiento`. No cambian lo que usa la app y escriben un informe aparte.

Resultado del 2026-12-16 con GPT-5.4 mini (40 platos de Nutrition5k, error medio de kcal): actual 27,9 %, porciones 34,8 %, razonamiento 28,5 %, las dos 27,3 %. Ninguna mejora de forma clara: queda la configuración actual.

**Resultado parcial:** se puede correr antes de tener los platos propios y las fotos sin comida. Esas filas quedan afuera y el informe lo aclara: sirve para descartar modelos, no para cerrar PA-05.

Son unos 200 pedidos (50 fotos × 4 modelos), con un costo de centavos a pocos dólares en total. Antes de correrlo, revisá que los precios de `PRECIOS_VISION` (`packages/shared/src/ia-fotos/analisis.ts`) sigan siendo los de las páginas oficiales: el informe calcula el costo con esa tabla.

## 4. Después del informe

- Configurá `VISION_PROVIDER`, `VISION_MODEL` y `VISION_API_KEY` en los secretos de las Edge Functions de producción (`supabase secrets set`).
- Cerrá PA-05 y SU-12 en `knowledge-base/` y anotá el costo por foto.
