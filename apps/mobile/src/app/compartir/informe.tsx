import { nombreArchivoInforme, pedidoInformeSchema, SECCIONES_ENLACE, type SeccionEnlace } from "@app/shared";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, CampoTexto, EtiquetaSeccion, Lista } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Casilla } from "@/componentes/compartir/Piezas";
import { PedirFecha } from "@/componentes/nutricion/PedirFecha";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { t } from "@/i18n/t";
import { compartirArchivo } from "@/lib/compartir-archivo";
import { enmascararFecha, fechaTipeadaAIso, hoyIso, sumarDias } from "@/lib/fecha";
import { generarInforme } from "@/lib/informe";
import { useApariencia } from "@/tema/apariencia";

const tipeada = (iso: string) => iso.split("-").reverse().join("/");

/** C-32 (mockups 2 a 6): qué incluir en el PDF; al generarlo se abre la hoja de compartir. */
export default function InformePdf() {
  const { tokens } = useApariencia();
  const { cadena } = useCadenaDeLaApp();
  const { nutricionBloqueada, faltaFechaNacimiento, legal, vigente } = useConsentimientos();
  const [desde, setDesde] = useState(() => tipeada(sumarDias(hoyIso(), -27)));
  const [hasta, setHasta] = useState(() => tipeada(hoyIso()));
  const [elegidas, setElegidas] = useState<SeccionEnlace[]>([...SECCIONES_ENLACE]);
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Las fotos son parte de las comidas: sin comidas no se incluyen.
  const secciones = SECCIONES_ENLACE.filter((s) => elegidas.includes(s) && (s !== "fotos" || elegidas.includes("comidas")));

  const generar = async () => {
    setError(null);
    const pedido = pedidoInformeSchema(hoyIso()).safeParse({
      desde: fechaTipeadaAIso(desde) ?? "",
      hasta: fechaTipeadaAIso(hasta) ?? "",
      secciones,
    });
    if (!pedido.success)
      return setError(t(secciones.length ? "compartir.informe.errores.RANGO_INVALIDO" : "compartir.informe.errores.sinSecciones"));
    if (!cadena) return;
    setGenerando(true);
    const r = await generarInforme(cadena.id, pedido.data);
    if (r.ok) {
      try {
        await compartirArchivo({
          nombre: nombreArchivoInforme(pedido.data.desde, pedido.data.hasta),
          contenido: r.pdf,
          mimeType: "application/pdf",
          uti: "com.adobe.pdf",
          titulo: t("compartir.informe.titulo"),
          borrarAlTerminar: true,
        });
      } catch {
        setError(t("compartir.errores.generico"));
      }
    } else setError(r.mensaje);
    setGenerando(false);
  };

  // Sin el permiso de compartir se activa primero, en la pantalla de C-31.
  if (legal !== "cargando" && !vigente("compartir_profesional")) return <Redirect href="/compartir" />;

  return (
    <PantallaAcceso volver={t("compartir.volver")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("compartir.informe.titulo")}</Texto>
      {legal === "cargando" ? (
        <ActivityIndicator color={tokens.brandAccent} />
      ) : faltaFechaNacimiento ? (
        <PedirFecha />
      ) : nutricionBloqueada ? (
        <>
          <Aviso tono="advertencia" texto={t("compartir.errores.REQUIERE_AUTORIZACION_TUTOR")} />
          <View style={{ flex: 1 }} />
          <Boton etiqueta={t("compartir.pedirAutorizacion")} grande onPress={() => router.push("/tutor-email")} />
        </>
      ) : (
        <>
          {generando ? (
            <View style={{ gap: tokens.space3, alignItems: "center", paddingVertical: tokens.space6 }}>
              <ActivityIndicator size="large" color={tokens.brandAccent} />
              <Texto>{t("compartir.informe.armando")}</Texto>
              <Texto tamanio="sm" tono="muted">{t("compartir.informe.demora")}</Texto>
            </View>
          ) : (
            <>
              <EtiquetaSeccion>{t("compartir.fechas")}</EtiquetaSeccion>
              <View style={{ flexDirection: "row", gap: tokens.space3 }}>
                <View style={{ flex: 1 }}>
                  <CampoTexto etiqueta={t("compartir.desde")} value={desde} onChangeText={(v) => setDesde(enmascararFecha(v))} keyboardType="number-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <CampoTexto etiqueta={t("compartir.hasta")} value={hasta} onChangeText={(v) => setHasta(enmascararFecha(v))} keyboardType="number-pad" />
                </View>
              </View>
              <Texto tamanio="xs" tono="muted">{t("compartir.informe.rangoMaximo")}</Texto>
              <EtiquetaSeccion>{t("compartir.informe.queIncluir")}</EtiquetaSeccion>
              <Lista>
                {SECCIONES_ENLACE.map((s, i) => (
                  <Casilla
                    key={s}
                    primera={i === 0}
                    etiqueta={t(`compartir.seccion.${s}`)}
                    marcada={secciones.includes(s)}
                    deshabilitada={s === "fotos" && !elegidas.includes("comidas")}
                    onCambio={(v) => setElegidas((previas) => (v ? [...previas, s] : previas.filter((p) => p !== s)))}
                  />
                ))}
              </Lista>
              <Texto tamanio="xs" tono="muted">{t("compartir.informe.nuncaSeIncluye")}</Texto>
              <Aviso tono="advertencia" texto={t("compartir.informe.aviso")} />
              {error ? <Aviso tono="error" texto={error} /> : null}
            </>
          )}
          <View style={{ flex: 1 }} />
          <Boton
            etiqueta={t("compartir.informe.generar")}
            etiquetaCargando={t("compartir.informe.generando")}
            grande
            cargando={generando}
            onPress={() => void generar()}
          />
        </>
      )}
    </PantallaAcceso>
  );
}
