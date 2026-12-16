# Benchmark de visión — 2026-12-16 (variante: razonamiento)

Criterio (C-28 D11): el más barato con error medio de kcal ≤ 20 % y ≥ 98 % de JSON válido tras la corrección; a igual costo, menor latencia p95.
Las kcal son la suma de lo que estimó el modelo, sin cruzar con la base propia. Las fotos sin comida no entran en el error.

| Modelo | Origen | Fotos | Error kcal medio (%) | Error kcal p90 (%) | Error proteínas (%) | JSON al 1.er pedido (%) | JSON válido (%) | Latencia p50 (ms) | Latencia p95 (ms) | Tokens entrada / salida | Costo por foto (USD) | Sin comida detectadas |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| openai/gpt-5.4-mini | total | 42 | 28.5 | 54.4 | 30.5 | 100 | 100 | 5443 | 10858 | 789 / 820 | 0.00428 | 2/2 |
| openai/gpt-5.4-mini | nutrition5k | 40 | 28.5 | 54.4 | 30.5 | 100 | 100 | 5480 | 10858 | 757 / 857 | 0.00442 | 0/0 |
| openai/gpt-5.4-mini | propio | 2 | — | — | — | 100 | 100 | 1725 | 1974 | 1433 / 85 | 0.00146 | 2/2 |

Ningún modelo cumple el criterio: PA-05 sigue abierta.
⚠️ Resultado parcial: faltan los platos argentinos. Sirve para descartar modelos, no para cerrar PA-05.

## Dataset

- Thames et al., «Nutrition5k: Towards Automatic Nutritional Understanding of Generic Food», CVPR 2021. Dataset de Google Research bajo licencia CC BY 4.0 (https://github.com/google-research-datasets/Nutrition5k).
- Platos argentinos pesados por el equipo (`origen = propio` en `manifiesto.csv`); kcal de referencia calculadas con la base propia.
