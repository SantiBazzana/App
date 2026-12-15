import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Boton } from "@/componentes/Boton";
import { EstadoCentrado } from "@/componentes/Ejercicios";
import { CadenaDeLaAppProvider, useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { ConsentimientosProvider, useConsentimientos } from "@/estado/consentimientos";
import { useAperturaDePush, useRegistroDePush } from "@/estado/notificaciones";
import { OfflineProvider } from "@/estado/offline";
import { PreferenciasProvider, usePreferencias } from "@/estado/preferencias";
import { pantallaSegun } from "@/estado/reglas-cadena-de-la-app";
import { SesionProvider, useSesion } from "@/estado/sesion";
import { t } from "@/i18n/t";
import { iniciarObservabilidad } from "@/lib/observabilidad";
import { AparienciaProvider, useApariencia } from "@/tema/apariencia";

// C-26 (D5): Sentry, apagado si el build no trae DSN.
iniciarObservabilidad();

/** Une preferencias (tema, escala) y la marca de la app (color) en el proveedor de apariencia. */
function Apariencia({ children }: { children: ReactNode }) {
  const { preferencias } = usePreferencias();
  const { colorAcento } = useCadenaDeLaApp();
  return (
    <AparienciaProvider tema={preferencias.tema} escala={preferencias.escala} colorAcento={colorAcento}>
      {children}
    </AparienciaProvider>
  );
}

/**
 * Guardas con Stack.Protected (C-04 D1, C-51 D7): servicio finalizado, parte pública,
 * "todavía no sos parte" o pestañas. El router redirige solo cuando cambia la guarda.
 */
function Navegacion() {
  const { tokens, tema } = useApariencia();
  const { sesion, cargando, sinRespuesta, reintentar } = useSesion();
  const { servicio, membresia } = useCadenaDeLaApp();
  const { legal } = useConsentimientos();
  const pantalla = cargando ? "cargando" : pantallaSegun({ servicio, conSesion: !!sesion, membresia, legal });
  // C-43: con el permiso ya dado, renueva el token y los recordatorios; tocar una push abre su pantalla.
  useRegistroDePush();
  useAperturaDePush(pantalla === "pestanas");
  if (pantalla === "cargando") {
    return (
      <View style={{ flex: 1, backgroundColor: tokens.colorBg, justifyContent: "center", padding: tokens.space4 }}>
        {cargando && sinRespuesta ? (
          <EstadoCentrado icono="cloud-off-outline" titulo={t("app.sinRespuestaTitulo")} texto={t("app.sinRespuestaTexto")} testID="sin-respuesta">
            <Boton etiqueta={t("app.reintentar")} onPress={reintentar} testID="reintentar-sesion" />
          </EstadoCentrado>
        ) : null}
      </View>
    );
  }
  return (
    <>
      <StatusBar style={tema === "claro" ? "dark" : "light"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
        <Stack.Protected guard={pantalla === "servicio-finalizado"}>
          <Stack.Screen name="servicio-finalizado" />
        </Stack.Protected>
        <Stack.Protected guard={pantalla === "pestanas"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="elegir-sede"
            options={{ presentation: "formSheet", sheetGrabberVisible: true, sheetAllowedDetents: [0.4, 0.8] }}
          />
          <Stack.Screen name="codigo-mostrador" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="privacidad" />
          <Stack.Screen name="tutor-email" />
          <Stack.Screen name="tutor-codigo" />
          <Stack.Screen name="compartir/index" />
          <Stack.Screen name="compartir/nuevo" />
          <Stack.Screen name="compartir/informe" />
          <Stack.Screen name="exportar-datos" />
          <Stack.Screen name="borrar-cuenta" />
          <Stack.Screen name="ejercicios" />
          <Stack.Screen name="maquina" />
          <Stack.Screen name="progreso" />
          <Stack.Screen name="cuerpo" />
          <Stack.Screen name="cuerpo-comparar" />
          <Stack.Screen name="comentarios" />
          <Stack.Screen name="notificaciones" />
          <Stack.Screen name="notificaciones-preferencias" />
          <Stack.Screen name="recordatorios" />
          <Stack.Screen name="resumen-semanal" />
          <Stack.Screen name="desafios/index" />
          <Stack.Screen name="desafios/[id]" />
          <Stack.Screen name="logros" />
          <Stack.Screen name="social/index" />
          <Stack.Screen name="social/activar" />
          <Stack.Screen name="social/buscar" />
          <Stack.Screen name="social/perfil/[id]" />
          <Stack.Screen name="social/lista" />
          <Stack.Screen name="social/ajustes" />
          <Stack.Screen name="nutricion" />
          {/* C-16 (D2): la sesión en curso, a pantalla completa fuera de las pestañas. */}
          <Stack.Screen name="sesion" options={{ presentation: "fullScreenModal" }} />
        </Stack.Protected>
        <Stack.Protected guard={pantalla === "onboarding-legal"}>
          <Stack.Screen name="antes-de-empezar" />
        </Stack.Protected>
        {/* Texto legal completo: estático y público, se abre desde el onboarding y desde Privacidad. */}
        <Stack.Screen name="legal/[documento]" />
        <Stack.Protected guard={pantalla === "sin-membresia"}>
          <Stack.Screen name="sin-membresia" />
          <Stack.Screen name="canjear" />
        </Stack.Protected>
        <Stack.Protected guard={pantalla === "publica"}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

// Caché de datos remotos (C-11 D2). Sin reintentos automáticos de mutaciones; las consultas reintentan una vez.
const clienteConsultas = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={clienteConsultas}>
      <SesionProvider>
        <CadenaDeLaAppProvider>
          {/* C-15: base local, sincronizador y cachés para entrenar sin conexión. */}
          <OfflineProvider>
            <ConsentimientosProvider>
              <PreferenciasProvider>
                <Apariencia>
                  <Navegacion />
                </Apariencia>
              </PreferenciasProvider>
            </ConsentimientosProvider>
          </OfflineProvider>
        </CadenaDeLaAppProvider>
      </SesionProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
