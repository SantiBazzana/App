import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { ActivityIndicator, Pressable, View, type PressableProps } from "react-native";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "./Texto";

export type VarianteBoton = "primario" | "secundario" | "fantasma" | "peligro" | "peligroFuerte";

export interface BotonProps extends Omit<PressableProps, "children"> {
  etiqueta: string;
  variante?: VarianteBoton;
  grande?: boolean;
  /** Muestra un indicador y el texto de carga; mientras tanto no se puede tocar (spec "Error y carga"). */
  cargando?: boolean;
  etiquetaCargando?: string;
  icono?: ComponentProps<typeof MaterialCommunityIcons>["name"];
}

/** Botón del design system: alto mínimo 48 (56 en grande), colores de la marca activa. */
export function Boton({ etiqueta, variante = "primario", grande, disabled, cargando, etiquetaCargando, icono, style, ...props }: BotonProps) {
  const { tokens } = useApariencia();
  const fondos: Record<VarianteBoton, string> = {
    primario: tokens.brandAccent,
    secundario: tokens.colorSurface2,
    fantasma: "transparent",
    peligro: tokens.colorDangerSoft,
    peligroFuerte: tokens.colorDanger,
  };
  const tonos = { primario: "sobreAcento", secundario: "normal", fantasma: "acento", peligro: "peligro", peligroFuerte: "sobrePeligro" } as const;
  const colorTexto = { primario: tokens.brandOnAccent, secundario: tokens.colorText, fantasma: tokens.brandAccentText, peligro: tokens.colorDanger, peligroFuerte: tokens.colorBg };
  const inactivo = !!disabled || !!cargando;
  const texto = cargando ? (etiquetaCargando ?? etiqueta) : etiqueta;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: inactivo, busy: !!cargando }}
      disabled={inactivo}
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
          opacity: disabled ? 0.45 : cargando ? 0.75 : 1,
          transform: [{ scale: estado.pressed && !inactivo ? 0.97 : 1 }],
        },
        typeof style === "function" ? style(estado) : style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
        {cargando ? <ActivityIndicator size="small" color={colorTexto[variante]} /> : null}
        {icono && !cargando ? <MaterialCommunityIcons name={icono} size={20} color={colorTexto[variante]} /> : null}
        <Texto tamanio={grande ? "lg" : "md"} peso="semibold" tono={tonos[variante]} centrado>
          {texto}
        </Texto>
      </View>
    </Pressable>
  );
}
