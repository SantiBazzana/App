import { Text, type TextProps } from "react-native";
import { useApariencia } from "@/tema/apariencia";

type Tamanio = "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | "3xl" | "display";
type Tono = "normal" | "muted" | "subtle" | "acento" | "peligro" | "exito" | "sobreAcento" | "sobrePeligro";
type Peso = "regular" | "medium" | "semibold" | "bold";

const CLAVE: Record<Tamanio, "textXs" | "textSm" | "textMd" | "textLg" | "textXl" | "text2xl" | "text3xl" | "textDisplay"> = {
  xs: "textXs",
  sm: "textSm",
  md: "textMd",
  lg: "textLg",
  xl: "textXl",
  "2xl": "text2xl",
  "3xl": "text3xl",
  display: "textDisplay",
};

export interface TextoProps extends TextProps {
  tamanio?: Tamanio;
  tono?: Tono;
  peso?: Peso;
  centrado?: boolean;
  mayusculas?: boolean;
}

/** Texto con tamaño, color y peso desde los tokens (escala ajustable incluida). */
export function Texto({ tamanio = "md", tono = "normal", peso = "regular", centrado, mayusculas, style, ...props }: TextoProps) {
  const { tokens, texto } = useApariencia();
  const colores: Record<Tono, string> = {
    normal: tokens.colorText,
    muted: tokens.colorTextMuted,
    subtle: tokens.colorTextSubtle,
    acento: tokens.brandAccentText,
    peligro: tokens.colorDanger,
    exito: tokens.colorSuccess,
    sobreAcento: tokens.brandOnAccent,
    sobrePeligro: tokens.colorBg,
  };
  const pesos: Record<Peso, number> = {
    regular: tokens.weightRegular,
    medium: tokens.weightMedium,
    semibold: tokens.weightSemibold,
    bold: tokens.weightBold,
  };
  const tamano = texto[CLAVE[tamanio]];
  const grande = tamanio === "2xl" || tamanio === "3xl" || tamanio === "display";
  return (
    <Text
      {...props}
      style={[
        {
          color: colores[tono],
          fontSize: tamano,
          lineHeight: Math.round(tamano * (grande ? tokens.leadingTight : tokens.leadingNormal)),
          fontWeight: String(pesos[peso]) as "400",
          textAlign: centrado ? "center" : undefined,
          textTransform: mayusculas ? "uppercase" : undefined,
          letterSpacing: mayusculas ? 0.6 : undefined,
          fontVariant: ["tabular-nums"],
        },
        style,
      ]}
    />
  );
}
