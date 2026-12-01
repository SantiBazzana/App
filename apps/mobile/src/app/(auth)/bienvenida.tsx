import { router } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { AparienciaProvider, useApariencia } from "@/tema/apariencia";

function Contenido() {
  const { tokens } = useApariencia();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }}>
      <View style={{ flex: 1, justifyContent: "space-between", padding: tokens.space6 }}>
        <View
          accessibilityRole="image"
          accessibilityLabel={t("bienvenida.logoProvisorio")}
          style={{
            alignSelf: "flex-start",
            borderWidth: 2,
            borderStyle: "dashed",
            borderColor: tokens.colorTextMuted,
            borderRadius: tokens.radiusMd,
            paddingHorizontal: tokens.space3,
            paddingVertical: tokens.space2,
          }}
        >
          <Texto tamanio="xs" tono="muted" peso="bold" mayusculas>
            Logo provisorio
          </Texto>
        </View>
        <View style={{ gap: tokens.space4 }}>
          <Texto tamanio="3xl" peso="bold">{t("bienvenida.titulo")}</Texto>
          <Texto tono="muted">{t("bienvenida.subtitulo")}</Texto>
        </View>
        <View style={{ gap: tokens.space3 }}>
          {/* Login real en C-05; hasta entonces, en desarrollo, ingreso con usuarios del seed. */}
          <Boton etiqueta={t("bienvenida.ingresar")} grande onPress={() => router.push("/ingresar")} />
          <Boton etiqueta={t("bienvenida.tengoCodigo")} variante="secundario" grande disabled />
          <Texto tamanio="xs" tono="subtle" centrado>{t("bienvenida.legal")}</Texto>
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Sin sesión no se conoce la cadena: la bienvenida usa siempre la marca de la plataforma. */
export default function Bienvenida() {
  const { tema, escala } = useApariencia();
  return (
    <AparienciaProvider tema={tema} escala={escala} colorAcento={null}>
      <Contenido />
    </AparienciaProvider>
  );
}
