import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, CampoTexto, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { t } from "@/i18n/t";
import { cargarPedido, pedirPorEmail, type Pedido } from "@/lib/autorizacion-tutor";
import { fechaYHora } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/** C-52 (mockups 2 y 3): pedir la autorización por email y ver cómo va. */
export default function TutorPorEmail() {
  const { tokens } = useApariencia();
  const { cadena } = useCadenaDeLaApp();
  const { recargar } = useConsentimientos();
  const gimnasioId = cadena?.id ?? null;
  // `undefined`: todavía cargando; `null`: no se pudo leer (se puede pedir igual).
  const [pedido, setPedido] = useState<Pedido | null | undefined>(undefined);
  const [cambiando, setCambiando] = useState(false);
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const leer = useCallback(async () => {
    if (!gimnasioId) return;
    const p = await cargarPedido(gimnasioId);
    setPedido(p);
    if (p?.estado === "autorizada") recargar?.();
  }, [gimnasioId, recargar]);

  useFocusEffect(
    useCallback(() => {
      void leer();
    }, [leer]),
  );

  const enviar = async () => {
    if (!gimnasioId) return;
    setEnviando(true);
    setError(null);
    const r = await pedirPorEmail(gimnasioId, email);
    if (r.ok) {
      await leer();
      setCambiando(false);
      setEmail("");
    } else {
      setError(r.mensaje);
    }
    setEnviando(false);
  };

  const pendiente = pedido?.estado === "pendiente" && !cambiando;
  const sinEnvios = pedido?.enviosRestantes === 0;

  return (
    <PantallaAcceso volver={t("autorizacionTutor.volver")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("autorizacionTutor.emailTitulo")}</Texto>
      {pedido === undefined ? (
        <ActivityIndicator color={tokens.brandAccent} />
      ) : pedido?.estado === "autorizada" ? (
        <Aviso texto={t("autorizacionTutor.autorizado")} />
      ) : pendiente && pedido ? (
        <>
          <Aviso tono="advertencia" texto={t("autorizacionTutor.pendiente")} />
          <Tarjeta>
            <Dato etiqueta={t("autorizacionTutor.enviadoA")} valor={pedido.emailEnmascarado ?? ""} />
            <Dato etiqueta={t("autorizacionTutor.vence")} valor={pedido.venceEn ? fechaYHora(pedido.venceEn) : ""} />
          </Tarjeta>
          <Texto tamanio="sm" tono="muted">
            {sinEnvios ? t("autorizacionTutor.sinEnvios") : t("autorizacionTutor.quedan", { n: pedido.enviosRestantes })}
          </Texto>
          <Boton etiqueta={t("autorizacionTutor.reenviar")} variante="secundario" grande disabled={sinEnvios} onPress={() => setCambiando(true)} />
        </>
      ) : (
        <>
          {pedido?.estado === "rechazada" ? <Aviso tono="advertencia" texto={t("autorizacionTutor.rechazada")} /> : null}
          {pedido?.estado === "vencida" ? <Aviso tono="advertencia" texto={t("autorizacionTutor.vencida")} /> : null}
          <CampoTexto
            etiqueta={t("autorizacionTutor.email")}
            ayuda={t("autorizacionTutor.emailAyuda")}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
          />
          {error ? <Aviso tono="error" texto={error} testID="error-tutor" /> : null}
          {sinEnvios ? <Aviso texto={t("autorizacionTutor.sinEnvios")} /> : null}
          <Boton
            etiqueta={t("autorizacionTutor.enviar")}
            etiquetaCargando={t("autorizacionTutor.enviando")}
            grande
            cargando={enviando}
            disabled={sinEnvios || !email.trim()}
            onPress={() => void enviar()}
          />
        </>
      )}
      <View />
    </PantallaAcceso>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: tokens.space3 }}>
      <Texto tamanio="sm">{etiqueta}</Texto>
      <Texto tamanio="sm" peso="bold">{valor}</Texto>
    </View>
  );
}
