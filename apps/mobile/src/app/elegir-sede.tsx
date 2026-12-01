import { router, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

/** Hoja para elegir la sede del código de mostrador, si el admin tiene más de una (mockup 7). */
export default function ElegirSede() {
  const { tokens } = useApariencia();
  const { sedes = "[]" } = useLocalSearchParams<{ sedes?: string }>();
  const lista = JSON.parse(sedes) as { id: string; nombre: string }[];
  return (
    <View style={{ flex: 1, backgroundColor: tokens.colorSurface, padding: tokens.space4, gap: tokens.space3 }}>
      <Texto tamanio="lg" peso="bold" accessibilityRole="header">{t("mostrador.elegirSede")}</Texto>
      {lista.map((s) => (
        <Pressable
          key={s.id}
          accessibilityRole="button"
          accessibilityLabel={s.nombre}
          onPress={() => router.replace({ pathname: "/codigo-mostrador", params: { sede: s.id, nombreSede: s.nombre } })}
          style={{
            minHeight: tokens.touchPrimary,
            justifyContent: "center",
            paddingHorizontal: tokens.space3,
            borderRadius: tokens.radiusMd,
            borderWidth: 1,
            borderColor: tokens.colorBorder,
            backgroundColor: tokens.colorSurface2,
          }}
        >
          <Texto>{s.nombre}</Texto>
        </Pressable>
      ))}
    </View>
  );
}
