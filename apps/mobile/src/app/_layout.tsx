import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { type ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CadenaActivaProvider, useCadenaActiva } from "@/estado/cadena-activa";
import { PreferenciasProvider, usePreferencias } from "@/estado/preferencias";
import { SesionProvider, useSesion } from "@/estado/sesion";
import { View } from "react-native";
import { AparienciaProvider, useApariencia } from "@/tema/apariencia";

/** Une preferencias (tema, escala) y cadena activa (color) en el proveedor de apariencia (D2). */
function Apariencia({ children }: { children: ReactNode }) {
  const { preferencias } = usePreferencias();
  const { activa } = useCadenaActiva();
  return (
    <AparienciaProvider tema={preferencias.tema} escala={preferencias.escala} colorAcento={activa?.colorAcento ?? null}>
      {children}
    </AparienciaProvider>
  );
}

/**
 * Guarda de sesión con Stack.Protected (design D1): sin sesión solo existe la parte pública;
 * con sesión, solo las pestañas y la hoja de cambio de gimnasio. El router redirige solo.
 */
function Navegacion() {
  const { tokens, tema } = useApariencia();
  const { sesion, cargando } = useSesion();
  if (cargando) return <View style={{ flex: 1, backgroundColor: tokens.colorBg }} />;
  return (
    <>
      <StatusBar style={tema === "claro" ? "dark" : "light"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
        <Stack.Protected guard={!!sesion}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="cambiar-gimnasio"
            options={{ presentation: "formSheet", sheetGrabberVisible: true, sheetAllowedDetents: [0.5, 0.9] }}
          />
        </Stack.Protected>
        <Stack.Protected guard={!sesion}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SesionProvider>
        <PreferenciasProvider>
          <CadenaActivaProvider>
            <Apariencia>
              <Navegacion />
            </Apariencia>
          </CadenaActivaProvider>
        </PreferenciasProvider>
      </SesionProvider>
    </SafeAreaProvider>
  );
}
