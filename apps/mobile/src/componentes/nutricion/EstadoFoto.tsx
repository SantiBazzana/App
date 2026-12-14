import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import type { ComponentProps, ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

/** Piezas de la foto del plato (C-29, mockup 5 y 11–13). */

export function Imagen({ uri, alto }: { uri: string | null; alto: number }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ height: alto, borderRadius: tokens.radiusLg, overflow: "hidden", backgroundColor: tokens.colorSurface2 }}>
      {uri ? <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel={t("fotoPlato.imagenFoto")} /> : null}
    </View>
  );
}

/** Ícono (o indicador), título y explicación, con las acciones fijas abajo. */
export function EstadoCentrado({
  icono,
  titulo,
  texto,
  foto,
  pie,
  testID,
}: {
  icono?: ComponentProps<typeof MaterialCommunityIcons>["name"];
  titulo: string;
  texto: string;
  foto?: string | null;
  pie?: ReactNode;
  testID: string;
}) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flex: 1 }} testID={testID}>
      <View style={{ flex: 1, padding: tokens.space4, gap: tokens.space4 }}>
        {foto !== undefined ? <Imagen uri={foto} alto={220} /> : null}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: tokens.space3 }} accessibilityLiveRegion="polite">
          {icono ? (
            <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: tokens.brandAccentSoft }}>
              <MaterialCommunityIcons name={icono} size={28} color={tokens.brandAccentText} />
            </View>
          ) : (
            <ActivityIndicator size="large" color={tokens.brandAccent} />
          )}
          <Texto tamanio="xl" peso="bold" centrado accessibilityRole="header">{titulo}</Texto>
          <Texto tamanio="sm" tono="muted" centrado style={{ maxWidth: 300 }}>{texto}</Texto>
        </View>
      </View>
      {pie ? <View style={{ padding: tokens.space4, gap: tokens.space3 }}>{pie}</View> : null}
    </View>
  );
}
