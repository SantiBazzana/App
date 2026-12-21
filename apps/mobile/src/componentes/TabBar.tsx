import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "./Texto";

export interface PestanaDef {
  nombre: string;
  etiqueta: string;
  /** Texto a la vista cuando la completa no entra (C-56); `etiqueta` sigue siendo la accesible. */
  etiquetaCorta?: string;
  icono: keyof typeof MaterialCommunityIcons.glyphMap;
}

/** Estado mínimo que pasa el navegador de pestañas de Expo Router (tipado estructural). */
export interface EstadoTabs {
  state: { index: number; routes: readonly { key: string; name: string }[] };
  /** Navega a la pestaña por nombre de ruta. */
  irA: (nombre: string) => void;
}

/** Barra inferior del design system: ícono + texto; la activa con el acento de la cadena. */
export function TabBar({ pestanas, state, irA }: EstadoTabs & { pestanas: readonly PestanaDef[] }) {
  const { tokens } = useApariencia();
  const insets = useSafeAreaInsets();
  const activa = state.routes[state.index]?.name;
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        minHeight: tokens.tabbarHeight + insets.bottom,
        paddingBottom: insets.bottom,
        borderTopWidth: 1,
        borderTopColor: tokens.colorBorder,
        backgroundColor: tokens.colorSurface,
      }}
    >
      {pestanas.map((p) => {
        const seleccionada = p.nombre === activa;
        const color = seleccionada ? tokens.brandAccentText : tokens.colorTextSubtle;
        return (
          <Pressable
            key={p.nombre}
            accessibilityRole="tab"
            accessibilityLabel={p.etiqueta}
            accessibilityState={{ selected: seleccionada }}
            onPress={() => irA(p.nombre)}
            style={{ flex: 1, minHeight: tokens.touchMin, alignItems: "center", justifyContent: "center", gap: 2 }}
            testID={`pestana-${p.nombre}`}
          >
            <MaterialCommunityIcons name={p.icono} size={24} color={color} />
            <Texto tamanio="xs" peso={seleccionada ? "semibold" : "regular"} style={{ color }}>
              {p.etiquetaCorta ?? p.etiqueta}
            </Texto>
          </Pressable>
        );
      })}
    </View>
  );
}
