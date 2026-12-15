// Puente entre design-system/tokens.css (rev. 1, fuente de verdad) y las apps (regla dura 9).
import {
  CLAVES_DERIVADAS_DE_ACENTO,
  CLAVES_TAMANIO_TEXTO,
  tokensClaro,
  tokensOscuro,
  type Tokens,
} from "./tokens.generated.ts";

export { CLAVES_DERIVADAS_DE_ACENTO, CLAVES_TAMANIO_TEXTO, tokensClaro, tokensOscuro, type Tokens };

export type Tema = "oscuro" | "claro";

export const tokensDeTema = (tema: Tema): Tokens => (tema === "claro" ? tokensClaro : tokensOscuro);

/** Escalas de texto que puede elegir el socio (tamaño de texto ajustable). */
export const ESCALAS_TEXTO = [0.9, 1, 1.15, 1.3] as const;

type ClaveTamanio = (typeof CLAVES_TAMANIO_TEXTO)[number];

const redondear1 = (n: number) => Math.round(n * 10) / 10;

/** Tamaños de texto en px para una escala dada (base × escala, un decimal). */
export function tamaniosDeTexto(escala: number, tokens: Tokens = tokensOscuro): Record<ClaveTamanio, number> {
  const tamanios = {} as Record<ClaveTamanio, number>;
  for (const clave of CLAVES_TAMANIO_TEXTO) tamanios[clave] = redondear1(tokens[clave] * escala);
  return tamanios;
}

// ---------- Color y contraste (WCAG 2.x) ----------

type Rgb = [number, number, number];

const HEX = /^#([0-9a-f]{6})$/i;

function hexARgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbAHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/** Mezcla un color con blanco (`hacia` = 255) o negro (0) en la proporción dada. */
function mezclar(rgb: Rgb, hacia: 0 | 255, proporcion: number): Rgb {
  return rgb.map((c) => c + (hacia - c) * proporcion) as Rgb;
}

function luminancia([r, g, b]: Rgb): number {
  const canal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Ratio de contraste WCAG entre dos colores hex (1 a 21). */
export function contraste(hexA: string, hexB: string): number {
  const [l1, l2] = [luminancia(hexARgb(hexA)), luminancia(hexARgb(hexB))].sort((a, b) => b - a) as [
    number,
    number,
  ];
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Contraste mínimo AA para texto normal. */
export const CONTRASTE_MINIMO = 4.5;
const TEXTO_OSCURO = "#0e0f11";
const TEXTO_CLARO = "#ffffff";

/** Ajusta el acento (aclarando u oscureciendo) hasta que sea legible como texto sobre `fondo`. */
function acentoLegibleSobre(acento: string, fondo: string, tema: Tema): string {
  const hacia = tema === "oscuro" ? 255 : 0;
  const base = hexARgb(acento);
  for (let paso = 0; paso <= 10; paso += 1) {
    const candidato = rgbAHex(mezclar(base, hacia, paso / 10));
    if (contraste(candidato, fondo) >= CONTRASTE_MINIMO) return candidato;
  }
  return tema === "oscuro" ? TEXTO_CLARO : TEXTO_OSCURO;
}

export interface MarcaAplicada {
  tokens: Tokens;
  /** Contraste del texto sobre el acento (botones primarios). */
  contrasteSobreAcento: number;
  contrasteSuficiente: boolean;
  /** Contraste del acento usado como texto sobre la superficie del tema. */
  contrasteTextoSobreSuperficie: number;
}

export type ResultadoMarca =
  | { ok: true; valor: MarcaAplicada }
  | { ok: false; codigo: "COLOR_INVALIDO" };

/**
 * Aplica el acento de un gimnasio (marca blanca, RN-TE-03). Solo cambia los tokens `brand*` y los
 * que en el CSS derivan del acento; macros, tipos de serie y estados no cambian.
 */
export function aplicarMarca(tokens: Tokens, acentoHex: string, tema: Tema): ResultadoMarca {
  if (!HEX.test(acentoHex)) return { ok: false, codigo: "COLOR_INVALIDO" };
  const acento = acentoHex.toLowerCase();
  const rgb = hexARgb(acento);

  const contrasteOscuro = contraste(TEXTO_OSCURO, acento);
  const contrasteClaro = contraste(TEXTO_CLARO, acento);
  const sobreAcento = contrasteOscuro >= contrasteClaro ? TEXTO_OSCURO : TEXTO_CLARO;
  const contrasteSobreAcento = Math.max(contrasteOscuro, contrasteClaro);
  const textoAcento = acentoLegibleSobre(acento, tokens.colorSurface, tema);

  const nuevos: Tokens = {
    ...tokens,
    brandAccent: acento,
    brandAccentHover: rgbAHex(mezclar(rgb, 255, 0.2)),
    brandOnAccent: sobreAcento,
    brandAccentText: textoAcento,
    brandAccentSoft: `rgba(${rgb.join(", ")}, 0.14)`,
  };
  for (const clave of CLAVES_DERIVADAS_DE_ACENTO) {
    const anterior = tokens[clave];
    if (typeof anterior === "string") {
      (nuevos as unknown as Record<string, string>)[clave] = anterior.split(tokens.brandAccent).join(acento);
    }
  }

  return {
    ok: true,
    valor: {
      tokens: nuevos,
      contrasteSobreAcento: Math.round(contrasteSobreAcento * 100) / 100,
      contrasteSuficiente: contrasteSobreAcento >= CONTRASTE_MINIMO,
      contrasteTextoSobreSuperficie: Math.round(contraste(textoAcento, tokens.colorSurface) * 100) / 100,
    },
  };
}
