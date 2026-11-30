# @app/ui-tokens

Puente entre los tokens del design system y las apps (regla dura 9).

- **Fuente de verdad**: `design-system/tokens.css` (rev. 1, aprobado). No se editan valores acá.
- **Archivo generado**: `src/tokens.generated.ts`. No editarlo a mano.

## Regenerar después de cambiar `tokens.css`

```bash
pnpm --filter @app/ui-tokens generar
```

Si te olvidás, `pnpm test` falla con "Tokens desactualizados". Si el generador encuentra un valor que no sabe convertir, falla con un error que nombra la variable.

## Qué exporta

| Export | Para qué |
|---|---|
| `tokensOscuro`, `tokensClaro`, `tokensDeTema(tema)` | Todos los tokens por tema. El claro hereda del oscuro lo que no redefine |
| `Tokens` | Tipo con cada token: números en px o ms para React Native y strings para colores y sombras |
| `tamaniosDeTexto(escala)` | Tamaños de texto para la escala elegida por el socio (`ESCALAS_TEXTO`: 0,9 / 1 / 1,15 / 1,3) |
| `aplicarMarca(tokens, hex, tema)` | Aplica el acento de un gimnasio. Cambia solo los tokens `brand*` y los que derivan del acento (`CLAVES_DERIVADAS_DE_ACENTO`), elige texto blanco o negro según el contraste WCAG e informa si llega a 4,5:1. Si el color no es un hex válido devuelve `COLOR_INVALIDO` |
| `contraste(a, b)` | Ratio de contraste WCAG entre dos hex |

## Uso

```ts
import { aplicarMarca, tamaniosDeTexto, tokensDeTema } from "@app/ui-tokens";

const base = tokensDeTema("oscuro");
const marca = aplicarMarca(base, gimnasio.colorAcento, "oscuro");
const tokens = marca.ok ? marca.valor.tokens : base;
const texto = tamaniosDeTexto(1.15, tokens);
// <Text style={{ color: tokens.colorText, fontSize: texto.textMd }} />
```

En la web también se puede usar `design-system/tokens.css` directamente con `var(--…)`.
