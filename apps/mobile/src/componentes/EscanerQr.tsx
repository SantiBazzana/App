import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useEffect, useRef, useState } from "react";
import { Linking, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";
import { Boton } from "./Boton";
import { PantallaDeEstado } from "./PantallaDeEstado";
import { Texto } from "./Texto";

/**
 * Escáner de QR con la cámara (C-07 mockups 3–4; C-38 design D8). Lo comparten el canje de una
 * invitación (pantalla completa) y el escaneo de una máquina (recuadro con el código manual abajo).
 * Avisa una sola lectura: la cámara emite varias seguidas del mismo QR.
 */
export function EscanerQr({
  alLeer,
  alCancelar,
  apunta,
  variante = "pantalla",
}: {
  alLeer: (texto: string) => void;
  /** Pasar a escribir el código (y, en pantalla completa, volver). */
  alCancelar: () => void;
  apunta: string;
  variante?: "pantalla" | "recuadro";
}) {
  const { tokens } = useApariencia();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [linterna, setLinterna] = useState(false);
  const leido = useRef(false);
  const recuadro = variante === "recuadro";
  const preguntar = !!permiso && !permiso.granted && permiso.canAskAgain;

  useEffect(() => {
    if (preguntar) void pedirPermiso();
  }, [preguntar, pedirPermiso]);

  const esperando = <View style={recuadro ? { aspectRatio: 1, borderRadius: tokens.radiusLg, backgroundColor: tokens.colorSurface2 } : { flex: 1, backgroundColor: tokens.colorBg }} />;
  if (!permiso || preguntar) return esperando;

  if (!permiso.granted) {
    if (recuadro) {
      return (
        <View
          style={{ alignItems: "center", gap: tokens.space2, padding: tokens.space4, borderRadius: tokens.radiusLg, backgroundColor: tokens.colorSurface2 }}
          testID="sin-permiso-camara"
        >
          <MaterialCommunityIcons name="camera-off-outline" size={32} color={tokens.colorTextMuted} />
          <Texto peso="semibold" centrado>{t("unirse.sinCamaraTitulo")}</Texto>
          <Boton etiqueta={t("unirse.abrirConfiguracion")} variante="fantasma" onPress={() => void Linking.openSettings()} />
        </View>
      );
    }
    return (
      <PantallaDeEstado
        acento={false}
        icono={<MaterialCommunityIcons name="camera-off-outline" size={36} color={tokens.colorTextMuted} />}
        titulo={t("unirse.sinCamaraTitulo")}
        texto={t("unirse.sinCamaraTexto")}
        testID="sin-permiso-camara"
      >
        <Boton etiqueta={t("unirse.escribirCodigo")} grande onPress={alCancelar} />
        <Boton etiqueta={t("unirse.abrirConfiguracion")} variante="fantasma" onPress={() => void Linking.openSettings()} />
      </PantallaDeEstado>
    );
  }

  const leer = ({ data }: BarcodeScanningResult) => {
    if (leido.current) return;
    leido.current = true;
    alLeer(data);
  };

  if (recuadro) {
    return (
      <View style={{ aspectRatio: 1, borderRadius: tokens.radiusLg, overflow: "hidden", backgroundColor: tokens.colorSurface2 }} testID="escaner">
        <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={leer} />
        <View style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", gap: tokens.space3 }} pointerEvents="none">
          <View style={{ width: "62%", aspectRatio: 1, borderRadius: tokens.radiusLg, borderWidth: 4, borderColor: tokens.brandAccent }} />
          <Texto peso="semibold" centrado>{apunta}</Texto>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tokens.colorBg }} testID="escaner">
      <CameraView style={{ flex: 1 }} facing="back" enableTorch={linterna} barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={leer} />
      <SafeAreaView style={{ position: "absolute", inset: 0, justifyContent: "space-between", padding: tokens.space4 }} pointerEvents="box-none">
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Boton etiqueta={`‹ ${t("acceso.volver")}`} variante="fantasma" onPress={alCancelar} style={{ alignSelf: "flex-start" }} />
          <Boton etiqueta={t("unirse.linterna")} variante="fantasma" onPress={() => setLinterna((l) => !l)} style={{ alignSelf: "flex-start" }} />
        </View>
        <View style={{ alignItems: "center", gap: tokens.space4 }} pointerEvents="box-none">
          <View style={{ width: 230, height: 230, borderRadius: tokens.radiusLg, borderWidth: 4, borderColor: tokens.brandAccent }} />
          <Texto peso="semibold" centrado>{apunta}</Texto>
          <Boton etiqueta={t("unirse.escribirCodigo")} variante="secundario" onPress={alCancelar} style={{ alignSelf: "center" }} />
        </View>
        <View />
      </SafeAreaView>
    </View>
  );
}
