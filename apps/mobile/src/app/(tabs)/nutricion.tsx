import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { etiquetas, MOMENTOS_COMIDA, type FechaISO, type MomentoComida } from "@app/shared";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import {
  AccesoHistorial,
  avisoDeCopia,
  AvisoResultado,
  diaConPreposicion,
  EnlaceCopiarDia,
  HojaCopiar,
  HojaGuardarComida,
  HojaMomento,
  textoDiaEnFrase,
  type OrigenCopia,
} from "@/componentes/nutricion/Copiar";
import { FotosPorRevisar } from "@/componentes/nutricion/FotosPorRevisar";
import { PedirFecha } from "@/componentes/nutricion/PedirFecha";
import { AccesoMisComidas } from "@/componentes/nutricion/Galeria";
import { AvisoDeCarga, HojaRepetirCarga, useCargaDeDieta, type CargaDeDietaEnPantalla } from "@/componentes/nutricion/CargarDieta";
import { NutricionistaEnNutricion } from "@/componentes/nutricion/Dieta";
import { AccesoMisAlimentos, AguaTarjeta, AvisoDeshacer, MomentoDelDia, ResumenDelDiaTarjeta, SelectorDia } from "@/componentes/nutricion/Diario";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { mostrarAvisoNutricion, useAvisoNutricion, useCopiarComida, useCopiarDia, useGuardarComida } from "@/estado/comidas-guardadas";
import { textoItems } from "@/lib/comidas-guardadas";
import { useConsentimientos } from "@/estado/consentimientos";
import { deshacerBorrado, useAguaDelDia, useBorradoPendiente, useResumenDelDia } from "@/estado/diario";
import { useMetasDeHoy } from "@/estado/metas";
import { useMiDieta, useMiNutricionista } from "@/estado/nutricionista";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoKcal } from "@/lib/diario";
import { hoyIso } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/** Estado centrado de la pestaña cuando falta el consentimiento (mockup 7 y 8). */
function EstadoNutricion({
  bloqueada,
  children,
}: {
  bloqueada: boolean;
  children: ReactNode;
}) {
  const { tokens } = useApariencia();
  return (
    <View style={{ alignItems: "center", gap: tokens.space4, paddingVertical: tokens.space8 }} testID={bloqueada ? "nutricion-bloqueada" : "nutricion-sin-consentimiento"}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bloqueada ? tokens.colorWarningSoft : tokens.brandAccentSoft,
        }}
      >
        <MaterialCommunityIcons
          name={bloqueada ? "lock-outline" : "food-apple-outline"}
          size={36}
          color={bloqueada ? tokens.colorWarning : tokens.brandAccentText}
        />
      </View>
      <Texto tamanio="2xl" peso="bold" centrado accessibilityRole="header">
        {bloqueada ? t("nutricionConsentimiento.bloqueadaTitulo") : t("nutricionConsentimiento.activarTitulo")}
      </Texto>
      <Texto tono="muted" centrado style={{ maxWidth: 300 }}>
        {bloqueada ? t("nutricionConsentimiento.bloqueadaTexto") : t("nutricionConsentimiento.activarTexto")}
      </Texto>
      <View style={{ alignSelf: "stretch", gap: tokens.space3, marginTop: tokens.space2 }}>{children}</View>
    </View>
  );
}

/**
 * Con el consentimiento: el diario del día elegido (C-23) — resumen contra la meta, los 5 momentos
 * y el agua. Sin metas, el resumen muestra lo comido y la acción de configurarlas (C-22).
 */
function ConConsentimiento({ carga, fecha, onFecha }: { carga: CargaDeDietaEnPantalla; fecha: FechaISO; onFecha: (f: FechaISO) => void }) {
  const { tokens } = useApariencia();
  const hoy = hoyIso();
  const conectado = useHayRed();
  const borrado = useBorradoPendiente();
  const ocultos = useMemo(() => (borrado ? [borrado.item.id] : []), [borrado]);
  const resumen = useResumenDelDia(fecha, ocultos);
  const { agua, sumar, quitar } = useAguaDelDia(fecha);
  const { configuracion } = useMetasDeHoy();
  const descanso = configuracion.find((m) => m.tipoDia === "descanso");

  // C-53: "⋯" de un momento, copiar (una comida o el día) y guardar como comida.
  // C-55: la dieta y el nutricionista de la cadena.
  const { datos: nutricionista } = useMiNutricionista();
  const { datos: miDieta } = useMiDieta();

  const [menu, setMenu] = useState<MomentoComida | null>(null);
  const [copia, setCopia] = useState<OrigenCopia | null>(null);
  const [guardar, setGuardar] = useState<MomentoComida | null>(null);
  const [error, setError] = useState<string | null>(null);
  const copiarComida = useCopiarComida();
  const copiarDia = useCopiarDia();
  const guardarComida = useGuardarComida();
  const itemsDe = (m: MomentoComida | null) => (m ? resumen.items.filter((i) => i.momento === m) : []);
  const itemsCopia = copia?.tipo === "comida" ? itemsDe(copia.momento) : resumen.items;
  const cerrar = () => {
    setCopia(null);
    setGuardar(null);
    setError(null);
  };

  const confirmarCopia = async (destino: { fecha: FechaISO; momento: MomentoComida | null }) => {
    if (!copia) return;
    setError(null);
    const r =
      copia.tipo === "comida" && destino.momento
        ? await copiarComida.mutateAsync({ desde: { fecha, momento: copia.momento }, hasta: { fecha: destino.fecha, momento: destino.momento } })
        : await copiarDia.mutateAsync({ desde: fecha, hasta: destino.fecha });
    if (!r.ok) {
      setError(r.mensaje);
      return;
    }
    const lugar = destino.momento
      ? t("copiar.destinoComida", { momento: etiquetas.momentoComida[destino.momento], dia: diaConPreposicion(destino.fecha, hoy, "de") })
      : diaConPreposicion(destino.fecha, hoy, "a");
    mostrarAvisoNutricion(avisoDeCopia(r.dato, t("copiar.copiaste", { items: textoItems(r.dato.agregados), destino: lugar }), false));
    cerrar();
    onFecha(destino.fecha);
  };

  const confirmarGuardar = async (nombre: string) => {
    if (!guardar) return;
    setError(null);
    const r = await guardarComida.mutateAsync({ fecha, momento: guardar, nombre });
    if (!r.ok) {
      setError(r.mensaje);
      return;
    }
    mostrarAvisoNutricion({ texto: t("comidasGuardadas.guardaste", { nombre }), detalle: null });
    cerrar();
  };

  return (
    <>
      <FotosPorRevisar />
      <SelectorDia fecha={fecha} hoy={hoy} onCambio={onFecha} />
      {!resumen.cargando && resumen.items.length > 0 ? (
        <EnlaceCopiarDia deshabilitado={!conectado} onPress={() => setCopia({ tipo: "dia" })} />
      ) : null}
      {!conectado ? (
        <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} testID="sin-conexion" />
      ) : null}
      {resumen.cargando ? (
        <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("diario.cargando")} />
      ) : resumen.error ? (
        <View style={{ gap: tokens.space3 }}>
          <Aviso tono="error" texto={t("diario.errorCarga")} testID="error-diario" />
          <Boton etiqueta={t("nutricion.reintentar")} variante="secundario" onPress={resumen.reintentar} />
        </View>
      ) : (
        <>
          <ResumenDelDiaTarjeta resumen={resumen} />
          {fecha === hoy ? <NutricionistaEnNutricion nutricionista={nutricionista} dieta={miDieta} carga={carga} /> : null}
          {resumen.metasDistintas && fecha === hoy ? (
            <Texto tamanio="sm" tono="muted">
              {resumen.huboEntreno
                ? t("nutricion.explicacionEntreno", { kcal: formatoKcal(descanso?.kcal ?? resumen.meta?.kcal ?? 0) })
                : t("nutricion.explicacionDescanso")}
            </Texto>
          ) : null}
          {MOMENTOS_COMIDA.map((m) => (
            <MomentoDelDia
              key={m}
              momento={m}
              items={resumen.items.filter((i) => i.momento === m)}
              subtotal={resumen.totales.porMomento[m]}
              agregarDeshabilitado={!conectado}
              onMas={() => setMenu(m)}
              onAgregar={() => router.push({ pathname: "/nutricion/agregar", params: { fecha, momento: m } })}
              onItem={(i) =>
                router.push({ pathname: i.recetaId ? "/nutricion/detalle-receta" : "/nutricion/alimento", params: { fecha, momento: i.momento, itemId: i.id } })
              }
            />
          ))}
          <AguaTarjeta
            agua={agua.data ?? { totalMl: 0, ultimaId: null }}
            metaMl={resumen.meta?.aguaMl ?? null}
            deshabilitado={!conectado || sumar.isPending || quitar.isPending}
            onSumar={() => sumar.mutate()}
            onQuitar={() => quitar.mutate()}
          />
          <AccesoMisComidas />
          <AccesoHistorial />
          <AccesoMisAlimentos />
          <Aviso texto={t("diario.avisoEstimado")} />
        </>
      )}
      <HojaRepetirCarga carga={carga} />
      <HojaMomento
        momento={menu}
        dia={textoDiaEnFrase(fecha, hoy)}
        onCerrar={() => setMenu(null)}
        onCopiar={() => {
          if (menu) setCopia({ tipo: "comida", momento: menu });
          setMenu(null);
        }}
        onGuardar={() => {
          setGuardar(menu);
          setMenu(null);
        }}
      />
      <HojaCopiar
        origen={copia}
        fecha={fecha}
        hoy={hoy}
        items={itemsCopia}
        conectado={conectado}
        cargando={copiarComida.isPending || copiarDia.isPending}
        error={error}
        onCopiar={(d) => void confirmarCopia(d)}
        onCerrar={cerrar}
      />
      <HojaGuardarComida
        momento={guardar}
        items={itemsDe(guardar)}
        conectado={conectado}
        cargando={guardarComida.isPending}
        error={error}
        onGuardar={(n) => void confirmarGuardar(n)}
        onCerrar={cerrar}
      />
    </>
  );
}

/** Fecha que llega por parámetro (abrir un día desde el historial, C-53). */
const fechaDeParametro = (valor: string | string[] | undefined): FechaISO | null =>
  typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor) ? valor : null;

export default function Nutricion() {
  const { servicio } = useCadenaDeLaApp();
  const { vigente, otorgar, nutricionBloqueada, faltaFechaNacimiento, autorizadoPorTutor, recargar } = useConsentimientos();
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parametro = fechaDeParametro(useLocalSearchParams<{ fecha?: string }>().fecha);
  const [fecha, setFecha] = useState<FechaISO>(parametro ?? hoyIso());
  // Un día abierto desde el historial cambia el día elegido (ajuste durante el render, sin efecto).
  const [ultimoParametro, setUltimoParametro] = useState(parametro);
  if (parametro !== ultimoParametro) {
    setUltimoParametro(parametro);
    if (parametro) setFecha(parametro);
  }
  const borrado = useBorradoPendiente();
  const aviso = useAvisoNutricion();
  const carga = useCargaDeDieta();
  const conConsentimiento = !!vigente("registro_nutricional");

  // Un menor: el tutor autoriza o revoca fuera de la app, así que al volver se lee de nuevo (C-52).
  const esMenor = nutricionBloqueada || autorizadoPorTutor;
  useFocusEffect(
    useCallback(() => {
      if (esMenor) recargar?.();
    }, [esMenor, recargar]),
  );

  const activar = async () => {
    setActivando(true);
    setError(null);
    const r = await otorgar(["registro_nutricional"]);
    setActivando(false);
    if (!r.ok) setError(r.mensaje);
  };

  return (
    <Pantalla
      flotante={
        !conConsentimiento ? null : carga.aviso ? (
          <AvisoDeCarga carga={carga} />
        ) : borrado ? (
          <AvisoDeshacer nombre={borrado.item.nombre} onDeshacer={deshacerBorrado} />
        ) : aviso ? (
          <AvisoResultado aviso={aviso} onListo={() => mostrarAvisoNutricion(null)} />
        ) : null
      }
    >
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("nutricion.titulo")}</Texto>
      {conConsentimiento ? (
        <ConConsentimiento carga={carga} fecha={fecha} onFecha={setFecha} />
      ) : nutricionBloqueada ? (
        <EstadoNutricion bloqueada>
          <Boton etiqueta={t("nutricionConsentimiento.pedirPorEmail")} grande onPress={() => router.push("/tutor-email")} />
          <Boton
            etiqueta={t("nutricionConsentimiento.firmarEnElGimnasio")}
            variante="secundario"
            grande
            onPress={() => router.push("/tutor-codigo")}
          />
        </EstadoNutricion>
      ) : faltaFechaNacimiento ? (
        <PedirFecha />
      ) : (
        <EstadoNutricion bloqueada={false}>
          {autorizadoPorTutor ? (
            <>
              <Aviso texto={t("autorizacionTutor.autorizado")} />
              <Texto tamanio="sm" tono="muted" centrado>{t("autorizacionTutor.sinBajarGrasa")}</Texto>
            </>
          ) : null}
          {error ? <Aviso tono="error" texto={error} testID="error-nutricion" /> : null}
          <Boton
            etiqueta={t("nutricionConsentimiento.activar")}
            etiquetaCargando={t("nutricionConsentimiento.activando")}
            grande
            cargando={activando}
            disabled={servicio === "suspendido"}
            onPress={() => void activar()}
          />
          <Boton
            etiqueta={t("nutricionConsentimiento.verQueIncluye")}
            variante="fantasma"
            onPress={() => router.push("/legal/registro_nutricional")}
          />
        </EstadoNutricion>
      )}
      {conConsentimiento ? null : <Aviso texto={t("nutricion.avisoProfesional")} />}
    </Pantalla>
  );
}
