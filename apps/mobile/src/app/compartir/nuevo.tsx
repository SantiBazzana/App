import { DIAS_DE_ENLACE, pedidoEnlaceSchema, SECCIONES_ENLACE, type SeccionEnlace } from "@app/shared";
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import { Share, View } from "react-native";
import { PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, CampoTexto, EtiquetaSeccion, Lista, SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Casilla } from "@/componentes/compartir/Piezas";
import { PedirFecha } from "@/componentes/nutricion/PedirFecha";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { t } from "@/i18n/t";
import { crearEnlace } from "@/lib/enlaces";
import { diaSemanaYMes, enmascararFecha, fechaTipeadaAIso, hoyIso, sumarDias } from "@/lib/fecha";

const tipeada = (iso: string) => iso.split("-").reverse().join("/");

/** C-31 (mockups 4, 5 y 8): qué se comparte y por cuánto tiempo; la dirección se muestra una sola vez. */
export default function NuevoEnlace() {
  const { cadena, servicio } = useCadenaDeLaApp();
  const { nutricionBloqueada, faltaFechaNacimiento, legal } = useConsentimientos();
  const [desde, setDesde] = useState(() => tipeada(sumarDias(hoyIso(), -28)));
  const [hasta, setHasta] = useState(() => tipeada(hoyIso()));
  const [elegidas, setElegidas] = useState<SeccionEnlace[]>(["comidas", "fotos", "entrenamientos"]);
  const [dias, setDias] = useState<(typeof DIAS_DE_ENLACE)[number]>(DIAS_DE_ENLACE[0]);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creado, setCreado] = useState<{ url: string; venceEn: string } | null>(null);
  const [copiado, setCopiado] = useState(false);

  // Las fotos son parte de las comidas: sin comidas no se comparten.
  const secciones = SECCIONES_ENLACE.filter((s) => elegidas.includes(s) && (s !== "fotos" || elegidas.includes("comidas")));

  const crear = async () => {
    setError(null);
    const pedido = pedidoEnlaceSchema(hoyIso()).safeParse({
      desde: fechaTipeadaAIso(desde) ?? "",
      hasta: fechaTipeadaAIso(hasta) ?? "",
      secciones,
      dias,
    });
    if (!pedido.success) return setError(t(secciones.length ? "compartir.errores.RANGO_INVALIDO" : "compartir.errores.sinSecciones"));
    if (!cadena) return;
    setCreando(true);
    const r = await crearEnlace(cadena.id, pedido.data);
    setCreando(false);
    if (r.ok) setCreado(r);
    else setError(r.mensaje);
  };

  if (creado) {
    return (
      <PantallaAcceso volver={t("compartir.tusEnlaces")}>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("compartir.creadoTitulo")}</Texto>
        <Aviso texto={t("compartir.creadoVence", { fecha: diaSemanaYMes(creado.venceEn) })} />
        <Tarjeta>
          <Texto tamanio="sm" selectable>{creado.url}</Texto>
        </Tarjeta>
        <Aviso tono="advertencia" texto={t("compartir.unaSolaVez")} />
        <View style={{ flex: 1 }} />
        <Boton etiqueta={t("compartir.compartir")} grande onPress={() => void Share.share({ message: creado.url }).catch(() => {})} />
        <Boton
          etiqueta={t(copiado ? "compartir.copiado" : "compartir.copiar")}
          variante="secundario"
          grande
          onPress={() => void Clipboard.setStringAsync(creado.url).then(() => setCopiado(true))}
        />
        <Boton etiqueta={t("compartir.listo")} variante="fantasma" onPress={() => router.back()} />
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso volver={t("compartir.tusEnlaces")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("compartir.nuevoTitulo")}</Texto>
      {legal === "cargando" ? null : faltaFechaNacimiento ? (
        <PedirFecha />
      ) : nutricionBloqueada ? (
        <>
          <Aviso tono="advertencia" texto={t("compartir.errores.REQUIERE_AUTORIZACION_TUTOR")} />
          <View style={{ flex: 1 }} />
          <Boton etiqueta={t("compartir.pedirAutorizacion")} grande onPress={() => router.push("/tutor-email")} />
        </>
      ) : (
        <>
          <EtiquetaSeccion>{t("compartir.fechas")}</EtiquetaSeccion>
          <CampoTexto etiqueta={t("compartir.desde")} value={desde} onChangeText={(v) => setDesde(enmascararFecha(v))} keyboardType="number-pad" />
          <CampoTexto etiqueta={t("compartir.hasta")} value={hasta} onChangeText={(v) => setHasta(enmascararFecha(v))} keyboardType="number-pad" />
          <EtiquetaSeccion>{t("compartir.queMostrar")}</EtiquetaSeccion>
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
          <Texto tamanio="xs" tono="muted">{t("compartir.nuncaSeComparte")}</Texto>
          <EtiquetaSeccion>{t("compartir.venceEn")}</EtiquetaSeccion>
          <SelectorSegmentado
            etiqueta={t("compartir.venceEn")}
            opciones={DIAS_DE_ENLACE.map((d) => ({ valor: d, etiqueta: t("compartir.dias", { n: d }) }))}
            seleccionado={dias}
            onCambio={setDias}
          />
          {error ? <Aviso tono="error" texto={error} /> : null}
          <View style={{ flex: 1 }} />
          <Boton
            etiqueta={t("compartir.crear")}
            etiquetaCargando={t("compartir.creando")}
            grande
            cargando={creando}
            disabled={servicio === "suspendido"}
            onPress={() => void crear()}
          />
        </>
      )}
    </PantallaAcceso>
  );
}
