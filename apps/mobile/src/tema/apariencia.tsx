import {
  aplicarMarca,
  CLAVES_TAMANIO_TEXTO,
  tamaniosDeTexto,
  tokensDeTema,
  type Tema,
  type Tokens,
} from "@app/ui-tokens";
import { createContext, useContext, useMemo, type ReactNode } from "react";

export type EscalaTexto = 0.9 | 1 | 1.15 | 1.3;
type ClaveTamanio = (typeof CLAVES_TAMANIO_TEXTO)[number];

export interface Apariencia {
  tema: Tema;
  escala: EscalaTexto;
  /** Tokens del tema con la marca de la cadena activa aplicada (o la de la plataforma). */
  tokens: Tokens;
  /** Tamaños de texto en puntos para la escala elegida. */
  texto: Record<ClaveTamanio, number>;
}

export interface EntradaApariencia {
  tema: Tema;
  escala: EscalaTexto;
  /** Color de acento de la cadena activa (#rrggbb) o null para la plataforma. */
  colorAcento: string | null;
}

/** Función pura (design D2): combina tema, escala y marca. Testeable sin React. */
export function resolverApariencia({ tema, escala, colorAcento }: EntradaApariencia): Apariencia {
  const base = tokensDeTema(tema);
  let tokens = base;
  if (colorAcento) {
    const marca = aplicarMarca(base, colorAcento, tema);
    if (marca.ok) tokens = marca.valor.tokens;
  }
  return { tema, escala, tokens, texto: tamaniosDeTexto(escala, tokens) };
}

const AparienciaContexto = createContext<Apariencia>(
  resolverApariencia({ tema: "oscuro", escala: 1, colorAcento: null }),
);

export function AparienciaProvider({ children, ...entrada }: EntradaApariencia & { children: ReactNode }) {
  const { tema, escala, colorAcento } = entrada;
  const valor = useMemo(() => resolverApariencia({ tema, escala, colorAcento }), [tema, escala, colorAcento]);
  return <AparienciaContexto.Provider value={valor}>{children}</AparienciaContexto.Provider>;
}

/** Todos los componentes leen colores y tamaños de acá (regla dura 9). */
export const useApariencia = (): Apariencia => useContext(AparienciaContexto);
