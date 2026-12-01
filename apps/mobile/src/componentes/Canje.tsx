import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Linking, Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { t } from "@/i18n/t";
import { codigoDesdeQr, mensajeDeCanje, normalizarCodigo } from "@/lib/codigo-invitacion";
import { canjearCodigo, guardarCodigoPendiente } from "@/lib/invitaciones";
import { useApariencia } from "@/tema/apariencia";
import { PantallaAcceso } from "./Acceso";
import { Aviso, CampoTexto } from "./Basicos";
import { Boton } from "./Boton";
import { PantallaDeEstado } from "./PantallaDeEstado";
import { Texto } from "./Texto";

/**
 * Canje de una invitación (spec canje-de-invitaciones, mockup 1–4): código con el botón de QR al
 * lado, escáner con la cámara y caso sin permiso. Sin sesión, el código se guarda y lleva al
 * registro; con sesión, se canjea y las guardas llevan a las pestañas.
 */
export function PantallaCanje({ conSesion }: { conSesion: boolean }) {
  const { tokens } = useApariencia();
  const { nombre, recargar } = useCadenaDeLaApp();
  const [codigo, setCodigo] = useState("");
  const [modo, setModo] = useState<"escribir" | "escanear">("escribir");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const unirme = async (texto: string) => {
    setError(null);
    if (!conSesion) {
      if (!normalizarCodigo(texto)) {
        setError(mensajeDeCanje("INVITACION_INEXISTENTE"));
        return;
      }
      await guardarCodigoPendiente(texto);
      router.push({ pathname: "/registro", params: { codigo: "guardado" } });
      return;
    }
    setEnviando(true);
    const r = await canjearCodigo(texto);
    setEnviando(false);
    if (r.ok) recargar();
    else setError(mensajeDeCanje(r.error));
  };

  if (modo === "escanear") {
    return (
      <Escaner
        alLeer={(texto) => {
          setModo("escribir");
          const leido = codigoDesdeQr(texto);
          if (!leido) {
            setError(mensajeDeCanje("INVITACION_INEXISTENTE"));
            return;
          }
          setCodigo(leido);
          void unirme(leido);
        }}
        alCancelar={() => setModo("escribir")}
      />
    );
  }

  return (
    <PantallaAcceso>
      <Texto tamanio="xs" tono="acento" peso="bold" mayusculas>{nombre}</Texto>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("unirse.titulo")}</Texto>
      <Texto tamanio="sm" tono="muted">{t("unirse.texto")}</Texto>
      {error ? <Aviso tono="error" texto={error} testID="error-canje" /> : null}
      <View style={{ flexDirection: "row", gap: tokens.space2, alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <CampoTexto
            etiqueta={t("unirse.codigo")}
            value={codigo}
            onChangeText={(v) => setCodigo(v.toUpperCase())}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            error={error ? " " : undefined}
            onSubmitEditing={() => void unirme(codigo)}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("unirse.escanear")}
          onPress={() => setModo("escanear")}
          style={{
            width: tokens.touchMin,
            height: tokens.touchMin,
            borderRadius: tokens.radiusMd,
            borderWidth: 1,
            borderColor: tokens.colorBorder,
            backgroundColor: tokens.brandAccentSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <MaterialCommunityIcons name="qrcode-scan" size={24} color={tokens.brandAccentText} />
        </Pressable>
      </View>
      <Texto tamanio="xs" tono="muted">{t("unirse.ayuda")}</Texto>
      <Boton
        etiqueta={t("unirse.unirme")}
        etiquetaCargando={t("unirse.uniendote")}
        grande
        cargando={enviando}
        disabled={!codigo.trim()}
        onPress={() => void unirme(codigo)}
      />
      <Texto tamanio="sm" tono="muted" centrado style={{ marginTop: "auto" }}>{t("unirse.sinCodigo")}</Texto>
    </PantallaAcceso>
  );
}

/** Escáner de QR con la cámara (mockup 3) y caso sin permiso (mockup 4). */
function Escaner({ alLeer, alCancelar }: { alLeer: (texto: string) => void; alCancelar: () => void }) {
  const { tokens } = useApariencia();
  const [permiso, pedirPermiso] = useCameraPermissions();
  const [linterna, setLinterna] = useState(false);
  const leido = useRef(false);

  if (!permiso) return <View style={{ flex: 1, backgroundColor: tokens.colorBg }} />;

  if (!permiso.granted) {
    if (permiso.canAskAgain) {
      void pedirPermiso();
      return <View style={{ flex: 1, backgroundColor: tokens.colorBg }} />;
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
    if (leido.current) return; // la cámara emite varias lecturas seguidas del mismo QR
    leido.current = true;
    alLeer(data);
  };

  return (
    <View style={{ flex: 1, backgroundColor: tokens.colorBg }} testID="escaner">
      <CameraView
        style={{ flex: 1 }}
        facing="back"
        enableTorch={linterna}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={leer}
      />
      <SafeAreaView style={{ position: "absolute", inset: 0, justifyContent: "space-between", padding: tokens.space4 }} pointerEvents="box-none">
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Boton etiqueta={`‹ ${t("acceso.volver")}`} variante="fantasma" onPress={alCancelar} style={{ alignSelf: "flex-start" }} />
          <Boton etiqueta={t("unirse.linterna")} variante="fantasma" onPress={() => setLinterna((l) => !l)} style={{ alignSelf: "flex-start" }} />
        </View>
        <View style={{ alignItems: "center", gap: tokens.space4 }} pointerEvents="box-none">
          <View style={{ width: 230, height: 230, borderRadius: tokens.radiusLg, borderWidth: 4, borderColor: tokens.brandAccent }} />
          <Texto peso="semibold" centrado>{t("unirse.apunta")}</Texto>
          <Boton etiqueta={t("unirse.escribirCodigo")} variante="secundario" onPress={alCancelar} style={{ alignSelf: "center" }} />
        </View>
        <View />
      </SafeAreaView>
    </View>
  );
}
