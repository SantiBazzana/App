import { formatearCodigoTutor } from "@app/shared";
import { tokensDeTema } from "@app/ui-tokens";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { t } from "@/i18n/t";
import { pedirCodigo } from "@/lib/autorizacion-tutor";
import { useApariencia } from "@/tema/apariencia";

// El QR va siempre oscuro sobre claro (en los dos temas) para que cualquier cámara lo lea.
const CLARO = tokensDeTema("claro");

/** C-52 (mockup 4): el código que la recepción carga en el panel, delante del tutor. */
export default function TutorEnRecepcion() {
  const { tokens } = useApariencia();
  const { cadena } = useCadenaDeLaApp();
  const gimnasioId = cadena?.id ?? null;
  // `undefined`: generando; `null`: no se pudo.
  const [codigo, setCodigo] = useState<{ codigo: string; venceEn: string } | null | undefined>(undefined);
  const [ahora, setAhora] = useState(() => Date.now());

  const generar = useCallback(async () => {
    if (!gimnasioId) return;
    const nuevo = await pedirCodigo(gimnasioId);
    setAhora(Date.now());
    setCodigo(nuevo);
  }, [gimnasioId]);

  useEffect(() => {
    void (async () => generar())();
    const reloj = setInterval(() => setAhora(Date.now()), 15_000);
    return () => clearInterval(reloj);
  }, [generar]);

  const minutos = codigo ? Math.ceil((Date.parse(codigo.venceEn) - ahora) / 60_000) : 0;

  return (
    <PantallaAcceso volver={t("autorizacionTutor.volver")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("autorizacionTutor.codigoTitulo")}</Texto>
      <Texto>{t("autorizacionTutor.codigoTexto")}</Texto>
      {codigo === undefined ? <ActivityIndicator color={tokens.brandAccent} style={{ marginVertical: tokens.space8 }} /> : null}
      {codigo === null ? <Aviso tono="error" texto={t("autorizacionTutor.codigoError")} /> : null}
      {codigo && minutos > 0 ? (
        <>
          <View
            testID="qr-tutor"
            accessibilityRole="image"
            accessibilityLabel={t("autorizacionTutor.qr")}
            style={{ alignSelf: "center", padding: tokens.space4, borderRadius: tokens.radiusMd, backgroundColor: CLARO.colorSurface }}
          >
            <QRCode value={codigo.codigo} size={200} color={CLARO.colorText} backgroundColor={CLARO.colorSurface} />
          </View>
          <Texto tamanio="3xl" peso="bold" centrado style={{ letterSpacing: 4 }}>{formatearCodigoTutor(codigo.codigo)}</Texto>
          <Texto tamanio="sm" tono="muted" centrado>{t("autorizacionTutor.codigoVence", { n: minutos })}</Texto>
        </>
      ) : null}
      {codigo && minutos <= 0 ? <Aviso tono="advertencia" texto={t("autorizacionTutor.codigoVencido")} /> : null}
      {codigo === undefined ? null : (
        <Boton etiqueta={t("autorizacionTutor.otroCodigo")} variante="secundario" grande onPress={() => void generar()} />
      )}
    </PantallaAcceso>
  );
}
