import { type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApariencia } from "@/tema/apariencia";
import { useCadenaActiva } from "@/estado/cadena-activa";
import { Texto } from "./Texto";

/** Contenedor de pantalla: fondo del tema, área segura superior y scroll. */
export function Pantalla({ children, conCadena = true }: { children: ReactNode; conCadena?: boolean }) {
  const { tokens } = useApariencia();
  const { activa } = useCadenaActiva();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: tokens.colorBg }}>
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
        {conCadena && activa ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tokens.brandAccent }} />
            <Texto tamanio="xs" tono="muted" peso="semibold" mayusculas testID="cadena-activa">
              {activa.nombre}
            </Texto>
          </View>
        ) : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
