import { MAX_PROFESIONALES } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import {
  HojaConfirmar,
  TarjetaAcceso,
  TarjetaInvitacion,
} from "@/componentes/profesionales/Piezas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { useProfesionales } from "@/estado/profesionales";
import { t } from "@/i18n/t";
import { cancelarInvitacion, reenviarInvitacion } from "@/lib/profesionales";

/** C-33 (mockups 1, 5 y 8): invitaciones pendientes y profesionales con acceso. */
export default function MisProfesionales() {
  const { cadena, servicio } = useCadenaDeLaApp();
  const { vigente: consentimiento } = useConsentimientos();
  const permitido = !!consentimiento("compartir_profesional");
  const { resultado, recargar } = useProfesionales(cadena?.id ?? null);
  const [aCancelar, setACancelar] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<{ tono: "error" | "info"; texto: string } | null>(null);

  const lista = resultado?.ok ? resultado.valor : null;
  const pendientes = lista?.invitaciones ?? [];
  const accesos = lista?.accesos ?? [];
  // Cuentan los accesos vigentes y las invitaciones que todavía sirven (RN: máximo de 3).
  const ocupados =
    accesos.filter((a) => a.estado === "vigente").length +
    pendientes.filter((i) => !i.vencida).length;
  const lleno = ocupados >= MAX_PROFESIONALES;

  const reenviar = async (id: string) => {
    setMensaje(null);
    setOcupado(true);
    const r = await reenviarInvitacion(id);
    setOcupado(false);
    setMensaje(
      r.ok
        ? r.valor.enviada
          ? { tono: "info", texto: t("profesionales.enviadaTexto", { email: r.valor.email }) }
          : { tono: "error", texto: t("profesionales.sinEnviarTexto") }
        : { tono: "error", texto: r.mensaje },
    );
    await recargar();
  };

  const cancelar = async () => {
    if (!aCancelar) return;
    setMensaje(null);
    setOcupado(true);
    const r = await cancelarInvitacion(aCancelar);
    setOcupado(false);
    setACancelar(null);
    if (!r.ok) setMensaje({ tono: "error", texto: r.mensaje });
    await recargar();
  };

  return (
    <PantallaAcceso volver={t("profesionales.volver")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">
        {t("profesionales.titulo")}
      </Texto>
      <Texto tono="muted">{t("profesionales.intro")}</Texto>
      {mensaje ? <Aviso tono={mensaje.tono} texto={mensaje.texto} /> : null}
      {!resultado ? <ActivityIndicator /> : null}
      {resultado && !resultado.ok ? <Aviso tono="advertencia" texto={resultado.mensaje} /> : null}
      {lista && pendientes.length > 0 ? (
        <>
          <EtiquetaSeccion>{t("profesionales.pendientes")}</EtiquetaSeccion>
          {pendientes.map((i) => (
            <TarjetaInvitacion
              key={i.id}
              invitacion={i}
              onReenviar={() => void reenviar(i.id)}
              onCancelar={() => setACancelar(i.id)}
            />
          ))}
        </>
      ) : null}
      {lista && accesos.length > 0 ? (
        <>
          <EtiquetaSeccion>{t("profesionales.accesos")}</EtiquetaSeccion>
          {accesos.map((a) => (
            <TarjetaAcceso
              key={a.id}
              acceso={a}
              onAbrir={() => router.push({ pathname: "/profesionales/[id]", params: { id: a.id } })}
            />
          ))}
        </>
      ) : null}
      {lista && pendientes.length === 0 && accesos.length === 0 ? (
        <Texto tamanio="sm" tono="muted">
          {t("profesionales.vacio")}
        </Texto>
      ) : null}
      <View style={{ flex: 1 }} />
      {lleno ? <Aviso tono="advertencia" texto={t("profesionales.maximo")} /> : null}
      {!permitido ? (
        <Aviso tono="advertencia" texto={t("profesionales.errores.SIN_CONSENTIMIENTO")} />
      ) : null}
      <Boton
        etiqueta={permitido ? t("profesionales.invitar") : t("compartir.activar")}
        grande
        disabled={(permitido && lleno) || servicio === "suspendido" || !lista}
        onPress={() => router.push(permitido ? "/profesionales/nuevo" : "/compartir")}
      />
      <HojaConfirmar
        visible={!!aCancelar}
        titulo={t("profesionales.cancelar")}
        texto={t("profesionales.cortarTexto")}
        confirmar={t("profesionales.cancelar")}
        cargando={ocupado}
        onConfirmar={() => void cancelar()}
        onCancelar={() => setACancelar(null)}
      />
    </PantallaAcceso>
  );
}
