import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { t } from "@/i18n/t";
import { abrirCodigoMostrador, cerrarCodigoMostrador, renovarCodigoMostrador } from "@/lib/invitaciones";
import { useApariencia } from "@/tema/apariencia";
import { tokensDeTema } from "@app/ui-tokens";

// El QR va siempre oscuro sobre claro (en los dos temas) para que cualquier cámara lo lea:
// se toman los neutros del tema claro del design system.
const CLARO = tokensDeTema("claro");

const RENOVAR_CADA_MS = 5 * 60 * 1000;

/**
 * Código de mostrador (C-07 D9, mockup 8): socio, usos ilimitados, para una sede. Mientras la
 * pantalla está abierta se mantiene encendida y el código se renueva; al salir, se cierra. Si la
 * app se cierra de golpe, la base lo vence sola a los 15 minutos.
 */
export default function CodigoMostrador() {
  useKeepAwake();
  const { tokens } = useApariencia();
  const { nombre } = useCadenaDeLaApp();
  const { sede = "", nombreSede = "" } = useLocalSearchParams<{ sede?: string; nombreSede?: string }>();
  const [abierto, setAbierto] = useState<{ id: string; codigo: string } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let id: string | null = null;
    let vigente = true;
    let renovacion: ReturnType<typeof setInterval> | undefined;
    abrirCodigoMostrador(sede)
      .then((c) => {
        id = c.id;
        if (!vigente) {
          void cerrarCodigoMostrador(c.id);
          return;
        }
        setAbierto(c);
        renovacion = setInterval(() => void renovarCodigoMostrador(c.id), RENOVAR_CADA_MS);
      })
      .catch(() => {
        if (vigente) setError(true);
      });
    return () => {
      vigente = false;
      if (renovacion) clearInterval(renovacion);
      if (id) void cerrarCodigoMostrador(id);
    };
  }, [sede]);

  return (
    <PantallaAcceso volver={t("mostrador.cerrar")}>
      <Texto tamanio="2xl" peso="bold" centrado accessibilityRole="header">{t("mostrador.titulo")}</Texto>
      <Texto tamanio="sm" tono="muted" centrado>{t("mostrador.sede", { gimnasio: nombre, sede: nombreSede })}</Texto>
      {error ? <Aviso tono="error" texto={t("mostrador.error")} /> : null}
      {abierto ? (
        <>
          <View
            accessibilityRole="image"
            accessibilityLabel={t("mostrador.qr", { codigo: abierto.codigo })}
            testID="qr-mostrador"
            style={{ alignSelf: "center", padding: tokens.space4, borderRadius: tokens.radiusMd, backgroundColor: CLARO.colorSurface }}
          >
            <QRCode value={abierto.codigo} size={200} color={CLARO.colorText} backgroundColor={CLARO.colorSurface} />
          </View>
          <Texto tamanio="3xl" peso="bold" centrado testID="codigo-mostrador" style={{ letterSpacing: 6 }}>
            {`${abierto.codigo.slice(0, 4)} ${abierto.codigo.slice(4)}`}
          </Texto>
          <View
            style={{
              alignSelf: "center",
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.space2,
              paddingHorizontal: tokens.space3,
              paddingVertical: tokens.space1,
              borderRadius: tokens.radiusFull,
              backgroundColor: tokens.colorSuccessSoft,
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.colorSuccess }} />
            <Texto tamanio="sm" peso="semibold" tono="exito">{t("mostrador.activo")}</Texto>
          </View>
          <Texto tamanio="xs" tono="muted" centrado>{t("mostrador.aviso")}</Texto>
        </>
      ) : !error ? (
        <ActivityIndicator color={tokens.brandAccent} style={{ marginVertical: tokens.space8 }} />
      ) : null}
      <Boton etiqueta={t("mostrador.cerrar")} variante="secundario" grande onPress={() => router.back()} />
    </PantallaAcceso>
  );
}
