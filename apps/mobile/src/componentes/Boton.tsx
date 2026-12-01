import { Pressable, type PressableProps } from "react-native";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "./Texto";

export type VarianteBoton = "primario" | "secundario" | "fantasma" | "peligro";

export interface BotonProps extends Omit<PressableProps, "children"> {
  etiqueta: string;
  variante?: VarianteBoton;
  grande?: boolean;
}

/** Botón del design system: alto mínimo 48 (56 en grande), colores de la marca activa. */
export function Boton({ etiqueta, variante = "primario", grande, disabled, style, ...props }: BotonProps) {
  const { tokens } = useApariencia();
  const fondos: Record<VarianteBoton, string> = {
    primario: tokens.brandAccent,
    secundario: tokens.colorSurface2,
    fantasma: "transparent",
    peligro: tokens.colorDangerSoft,
  };
  const tonos = { primario: "sobreAcento", secundario: "normal", fantasma: "acento", peligro: "peligro" } as const;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      {...props}
      style={(estado) => [
        {
          minHeight: grande ? tokens.touchPrimary : tokens.touchMin,
          paddingHorizontal: tokens.space5,
          borderRadius: tokens.radiusMd,
          backgroundColor: fondos[variante],
          borderWidth: variante === "secundario" ? 1 : 0,
          borderColor: tokens.colorBorder,
          alignItems: "center",
          justifyContent: "center",
          alignSelf: "stretch",
          opacity: disabled ? 0.45 : 1,
          transform: [{ scale: estado.pressed && !disabled ? 0.97 : 1 }],
        },
        typeof style === "function" ? style(estado) : style,
      ]}
    >
      <Texto tamanio={grande ? "lg" : "md"} peso="semibold" tono={tonos[variante]} centrado>
        {etiqueta}
      </Texto>
    </Pressable>
  );
}
