import { router } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

/** Bienvenida con la marca del gimnasio de la app (C-51): nombre, logo (provisorio) y color. */
export default function Bienvenida() {
  const { tokens } = useApariencia();
  const { nombre } = useCadenaDeLaApp();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }}>
      <View style={{ flex: 1, justifyContent: "space-between", padding: tokens.space6 }}>
        <View
          accessibilityRole="image"
          accessibilityLabel={t("bienvenida.logoProvisorio")}
          style={{
            alignSelf: "flex-start",
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: tokens.brandAccent,
            borderRadius: tokens.radiusMd,
            paddingHorizontal: tokens.space3,
            paddingVertical: tokens.space2,
          }}
        >
          <Texto tamanio="xs" tono="acento" peso="bold" mayusculas>
            {t("bienvenida.logoProvisorioTexto")}
          </Texto>
        </View>
        <View style={{ gap: tokens.space4 }}>
          <Texto tamanio="sm" tono="acento" peso="bold" mayusculas testID="nombre-app">
            {nombre}
          </Texto>
          <Texto tamanio="3xl" peso="bold">{t("bienvenida.titulo")}</Texto>
          <Texto tono="muted">{t("bienvenida.subtitulo")}</Texto>
        </View>
        <View style={{ gap: tokens.space3 }}>
          {/* Login real en C-05; hasta entonces, en desarrollo, ingreso con usuarios del seed. */}
          <Boton etiqueta={t("bienvenida.ingresar")} grande onPress={() => router.push("/ingresar")} />
          <Boton etiqueta={t("bienvenida.tengoCodigo")} variante="secundario" grande onPress={() => router.push("/codigo")} />
          <Texto tamanio="xs" tono="subtle" centrado>{t("bienvenida.legal")}</Texto>
        </View>
      </View>
    </SafeAreaView>
  );
}
