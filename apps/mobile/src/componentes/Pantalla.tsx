import { type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApariencia } from "@/tema/apariencia";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { t } from "@/i18n/t";
import { Aviso } from "./Basicos";
import { Texto } from "./Texto";

/**
 * Contenedor de pantalla: fondo del tema, área segura superior y scroll.
 * Con la cadena suspendida muestra el aviso fijo (spec app-de-la-cadena, "Servicio suspendido").
 * `flotante` queda sobre el scroll, abajo (el aviso de deshacer del diario).
 */
export function Pantalla({ children, conCadena = true, flotante }: { children: ReactNode; conCadena?: boolean; flotante?: ReactNode }) {
  const { tokens } = useApariencia();
  const { nombre, servicio } = useCadenaDeLaApp();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: tokens.colorBg }}>
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
        {conCadena ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tokens.brandAccent }} />
            <Texto tamanio="xs" tono="muted" peso="semibold" mayusculas testID="cadena-activa">
              {nombre}
            </Texto>
          </View>
        ) : null}
        {servicio === "suspendido" ? (
          <Aviso
            tono="advertencia"
            titulo={t("appDeLaCadena.suspendidoTitulo")}
            texto={t("appDeLaCadena.suspendidoTexto")}
            testID="servicio-suspendido"
          />
        ) : null}
        {children}
      </ScrollView>
      {flotante}
    </SafeAreaView>
  );
}
