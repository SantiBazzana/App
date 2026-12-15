import { estadoDeEnlace, MAX_ENLACES_VIGENTES } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, EtiquetaSeccion, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { HojaRevocar, TarjetaEnlace } from "@/componentes/compartir/Piezas";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { useEnlaces } from "@/estado/enlaces";
import { t } from "@/i18n/t";
import { revocarEnlace } from "@/lib/enlaces";
import { useApariencia } from "@/tema/apariencia";

/** C-31 (mockups 2, 3, 6 y 7): permiso para compartir y enlaces creados. C-32: entrada del informe. */
export default function CompartirConProfesional() {
  const { tokens } = useApariencia();
  const { cadena, nombre, servicio } = useCadenaDeLaApp();
  const { legal, vigente, otorgar } = useConsentimientos();
  const { resultado, recargar } = useEnlaces(cadena?.id ?? null);
  const [aRevocar, setARevocar] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const permitido = !!vigente("compartir_profesional");
  const suspendida = servicio === "suspendido";

  const activar = async () => {
    setError(null);
    setOcupado(true);
    const r = await otorgar(["compartir_profesional"]);
    setOcupado(false);
    if (!r.ok) setError(r.mensaje);
  };

  const revocar = async () => {
    if (!aRevocar) return;
    setError(null);
    setOcupado(true);
    const r = await revocarEnlace(aRevocar);
    if (r.ok) await recargar();
    else setError(r.mensaje);
    setOcupado(false);
    setARevocar(null);
  };

  const enlaces = resultado?.ok ? resultado.enlaces : [];
  const ahora = new Date();
  const lleno = enlaces.filter((e) => estadoDeEnlace(e, ahora) === "vigente").length >= MAX_ENLACES_VIGENTES;
  const cargando = legal === "cargando" || !resultado;
  const sinPermiso = !cargando && !permitido;

  return (
    <PantallaAcceso volver={t("compartir.volverPerfil")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">
        {t("compartir.titulo")}
      </Texto>
      {error ? <Aviso tono="error" texto={error} /> : null}
      {cargando ? <ActivityIndicator color={tokens.brandAccent} /> : null}
      {sinPermiso ? (
        <>
          <Texto>{t("compartir.permisoTexto", { gimnasio: nombre })}</Texto>
          <Texto tamanio="sm" tono="muted">{t("compartir.gimnasioNoVe")}</Texto>
          <View style={{ flex: 1 }} />
          <Boton etiqueta={t("compartir.activar")} grande cargando={ocupado} disabled={suspendida} onPress={() => void activar()} />
        </>
      ) : null}
      {!cargando && permitido ? (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={t("compartir.informe.titulo")} onPress={() => router.push("/compartir/informe")}>
            <Tarjeta>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: tokens.space3 }}>
                <Texto peso="semibold">{t("compartir.informe.titulo")}</Texto>
                <Texto tono="muted">›</Texto>
              </View>
              <Texto tamanio="sm" tono="muted">{t("compartir.informe.tarjeta")}</Texto>
            </Tarjeta>
          </Pressable>
          <EtiquetaSeccion>{t("compartir.tusEnlaces")}</EtiquetaSeccion>
          {enlaces.length === 0 ? <Texto>{t("compartir.intro")}</Texto> : null}
          {resultado && !resultado.ok ? <Aviso tono="advertencia" texto={resultado.mensaje} /> : null}
          {resultado?.ok && enlaces.length === 0 ? <Texto tamanio="sm" tono="muted">{t("compartir.vacio")}</Texto> : null}
          {enlaces.map((e) => (
            <TarjetaEnlace key={e.id} enlace={e} onRevocar={() => setARevocar(e.id)} />
          ))}
          <View style={{ flex: 1 }} />
          {lleno ? <Aviso tono="advertencia" texto={t("compartir.errores.DEMASIADOS_ENLACES")} /> : null}
          <Boton etiqueta={t("compartir.crear")} grande disabled={lleno || suspendida} onPress={() => router.push("/compartir/nuevo")} />
        </>
      ) : null}
      <HojaRevocar visible={!!aRevocar} cargando={ocupado} onConfirmar={() => void revocar()} onCancelar={() => setARevocar(null)} />
    </PantallaAcceso>
  );
}
