import { type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "./Texto";

/** Pantalla centrada con ícono, título, texto y acciones (sin membresía, servicio finalizado). */
export function PantallaDeEstado({
  icono,
  acento,
  titulo,
  texto,
  children,
  testID,
}: {
  icono: ReactNode;
  acento: boolean;
  titulo: string;
  texto: ReactNode;
  children?: ReactNode;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }} testID={testID}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: tokens.space6, gap: tokens.space4 }}>
        <View
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: acento ? tokens.brandAccentSoft : tokens.colorSurface2,
          }}
        >
          {icono}
        </View>
        <Texto tamanio="2xl" peso="bold" centrado accessibilityRole="header">
          {titulo}
        </Texto>
        <Texto tono="muted" centrado style={{ maxWidth: 300 }}>
          {texto}
        </Texto>
        {children ? <View style={{ alignSelf: "stretch", gap: tokens.space3, marginTop: tokens.space4 }}>{children}</View> : null}
      </View>
    </SafeAreaView>
  );
}
