import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { EstadoVacio, EtiquetaSeccion, Lista } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

// Las acciones se habilitan con la sesión en vivo (C-16) y las rutinas (C-13).
// La biblioteca de ejercicios se abre desde acá (C-11 D1).
export default function Entrenamiento() {
  const { tokens } = useApariencia();
  return (
    <Pantalla>
      <Texto tamanio="2xl" peso="bold">{t("entrenamiento.titulo")}</Texto>
      <Boton etiqueta={t("entrenamiento.empezarVacio")} grande disabled />
      <Lista>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("entrenamiento.ejercicios")}
          accessibilityHint={t("entrenamiento.ejerciciosTexto")}
          onPress={() => router.push("/ejercicios")}
          testID="abrir-ejercicios"
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.space3,
            minHeight: tokens.touchPrimary + tokens.space2,
            paddingHorizontal: tokens.space4,
            paddingVertical: tokens.space2,
            backgroundColor: pressed ? tokens.colorSurface2 : "transparent",
          })}
        >
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
            <MaterialCommunityIcons name="book-open-variant" size={20} color={tokens.brandAccentText} />
          </View>
          <View style={{ flex: 1 }}>
            <Texto peso="semibold">{t("entrenamiento.ejercicios")}</Texto>
            <Texto tamanio="sm" tono="muted">{t("entrenamiento.ejerciciosTexto")}</Texto>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={tokens.colorTextMuted} />
        </Pressable>
      </Lista>
      <EtiquetaSeccion>{t("entrenamiento.misRutinas")}</EtiquetaSeccion>
      <EstadoVacio
        icono={<MaterialCommunityIcons name="clipboard-text-outline" size={28} color={tokens.brandAccentText} />}
        titulo={t("entrenamiento.vacioTitulo")}
        texto={t("entrenamiento.vacioTexto")}
      >
        <Boton etiqueta={t("entrenamiento.crearRutina")} variante="secundario" disabled />
        <Boton etiqueta={t("entrenamiento.explorar")} variante="fantasma" disabled />
      </EstadoVacio>
    </Pantalla>
  );
}
