import {
  conGramos,
  etiquetas,
  GRAMOS_MAXIMOS_ITEM,
  itemDeAlimento,
  itemsDelResultado,
  itemsParaConfirmar,
  MOMENTOS_COMIDA,
  preguntasPendientes,
  totalesDelPlato,
  type ClaveOculto,
  type FechaISO,
  type ItemBorrador,
  type MomentoComida,
  type ResultadoAnalisisIa,
  type RespuestasOcultos,
} from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Aviso, CampoTexto, Chip, EtiquetaSeccion, SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, ChipOpcion, Dialogo, Hoja, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { EstadoCentrado, Imagen } from "@/componentes/nutricion/EstadoFoto";
import { Buscador, FilaLista, Lista, Valores } from "@/componentes/nutricion/Lista";
import { ConPie } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useBusqueda } from "@/estado/diario";
import { useFotoAnalizada, useFotoDeAnalisis, useMomentoConFoto, useRefrescarFotos, useUrlDeFoto } from "@/estado/foto-plato";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal, type AlimentoEncontrado } from "@/lib/diario";
import { hoyIso } from "@/lib/fecha";
import { confirmarComida, descartarFoto, type FotoAnalizada } from "@/lib/foto-plato";
import { useApariencia } from "@/tema/apariencia";

/** Estados del análisis y resultado editable (C-29, mockup 6–13). Las ediciones viven en la pantalla (D8). */

const PREGUNTAS = {
  aceite_manteca: { texto: "fotoPlato.preguntaAceite", busqueda: "fotoPlato.buscarAceite" },
  salsas_aderezos: { texto: "fotoPlato.preguntaSalsas", busqueda: "fotoPlato.buscarSalsas" },
  azucar_bebidas: { texto: "fotoPlato.preguntaAzucar", busqueda: "fotoPlato.buscarAzucar" },
} as const;

function Barra({ titulo, icono = "close" }: { titulo: string; icono?: "close" | "chevron-left" }) {
  return (
    <BarraNavegacion
      titulo={titulo}
      izquierda={<BotonIcono icono={icono} etiqueta={t("fotoPlato.cerrar")} onPress={() => volver("/nutricion")} testID="cerrar-resultado" />}
      respaldo="/nutricion"
    />
  );
}

export default function FotoResultado() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ fotoId?: string; analisisId?: string }>();
  const porAviso = useFotoDeAnalisis(params.fotoId ? null : (params.analisisId ?? null));
  const fotoId = params.fotoId ?? porAviso.data ?? null;
  const consulta = useFotoAnalizada(fotoId);
  const foto = consulta.data;
  const url = useUrlDeFoto(foto && !foto.cerrada ? foto.ruta : null).data ?? null;

  const momento = foto?.momento ?? "almuerzo";
  const fecha = foto?.fecha ?? hoyIso();
  const titulo = etiquetas.momentoComida[momento];
  const aMano = () => router.replace({ pathname: "/nutricion/agregar", params: { fecha, momento } });
  const otra = () => router.replace({ pathname: "/nutricion/agregar", params: { fecha, momento, foto: "1" } });
  const aNutricion = () => router.dismissTo("/nutricion");

  const cargando = consulta.isLoading || porAviso.isLoading;
  if (cargando) {
    return (
      <PantallaEjercicios testID="pantalla-foto-resultado">
        <Barra titulo={titulo} />
        <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("fotoPlato.cargando")} />
      </PantallaEjercicios>
    );
  }

  if (!foto || foto.cerrada) {
    const fallo = !!consulta.error || !!porAviso.error;
    return (
      <PantallaEjercicios testID="pantalla-foto-resultado">
        <Barra titulo={t("fotoPlato.tuFoto")} />
        <EstadoCentrado
          icono={fallo ? "alert-outline" : "image-off-outline"}
          titulo={t(fallo ? "fotoPlato.errorEnvioTitulo" : "fotoPlato.noDisponibleTitulo")}
          texto={t(fallo ? "fotoPlato.errorCarga" : "fotoPlato.noDisponibleTexto")}
          testID={fallo ? "error-foto" : "foto-no-disponible"}
          pie={<Boton etiqueta={t("fotoPlato.volverANutricion")} grande onPress={aNutricion} />}
        />
      </PantallaEjercicios>
    );
  }

  if (foto.estado === "analizando" || foto.estado === "reintentando") {
    const demora = foto.estado === "reintentando";
    return (
      <PantallaEjercicios testID="pantalla-foto-resultado">
        <Barra titulo={titulo} />
        <EstadoCentrado
          icono={demora ? "clock-outline" : undefined}
          titulo={t(demora ? "fotoPlato.reintentandoTitulo" : "fotoPlato.analizandoTitulo")}
          texto={t(demora ? "fotoPlato.reintentandoTexto" : "fotoPlato.analizandoTexto")}
          foto={demora ? undefined : url}
          testID={demora ? "reintentando" : "analizando"}
          pie={
            <>
              <Boton etiqueta={t("fotoPlato.entendido")} grande onPress={aNutricion} testID="entendido" />
              <Boton etiqueta={t("fotoPlato.cargarAMano")} variante="fantasma" onPress={aMano} testID="cargar-a-mano" />
            </>
          }
        />
      </PantallaEjercicios>
    );
  }

  if (foto.estado === "error" || !foto.resultado) {
    return (
      <PantallaEjercicios testID="pantalla-foto-resultado">
        <Barra titulo={titulo} />
        <EstadoCentrado
          icono="alert-outline"
          titulo={t("fotoPlato.errorTitulo")}
          texto={t("fotoPlato.errorTexto")}
          testID="error-analisis"
          pie={
            <>
              <Boton etiqueta={t("fotoPlato.cargarAMano")} grande onPress={aMano} testID="cargar-a-mano" />
              <Boton etiqueta={t("fotoPlato.otra")} variante="fantasma" onPress={otra} testID="sacar-otra" />
            </>
          }
        />
      </PantallaEjercicios>
    );
  }

  if (foto.resultado.sin_alimentos || foto.resultado.alimentos.length === 0) {
    return (
      <PantallaEjercicios testID="pantalla-foto-resultado">
        <Barra titulo={titulo} />
        <EstadoCentrado
          icono="magnify"
          titulo={t("fotoPlato.nadaTitulo")}
          texto={t("fotoPlato.nadaTexto")}
          foto={url}
          testID="sin-alimentos"
          pie={
            <>
              <Boton etiqueta={t("fotoPlato.otra")} grande onPress={otra} testID="sacar-otra" />
              <Boton etiqueta={t("fotoPlato.cargarAMano")} variante="fantasma" onPress={aMano} testID="cargar-a-mano" />
            </>
          }
        />
      </PantallaEjercicios>
    );
  }

  return <Revision key={foto.id} foto={foto} resultado={foto.resultado} url={url} fechaInicial={fecha} momentoInicial={momento} />;
}

function Revision({
  foto,
  resultado,
  url,
  fechaInicial,
  momentoInicial,
}: {
  foto: FotoAnalizada;
  resultado: ResultadoAnalisisIa;
  url: string | null;
  fechaInicial: FechaISO;
  momentoInicial: MomentoComida;
}) {
  const { tokens } = useApariencia();
  const conectado = useHayRed();
  const refrescar = useRefrescarFotos();
  const [items, setItems] = useState<ItemBorrador[]>(() => itemsDelResultado(resultado));
  const [respuestas, setRespuestas] = useState<RespuestasOcultos>({});
  const [momento, setMomento] = useState(momentoInicial);
  const [editando, setEditando] = useState<ItemBorrador | null>(null);
  const [busqueda, setBusqueda] = useState<string | null>(null);
  const [descartando, setDescartando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conFoto = useMomentoConFoto(fechaInicial, momento);

  const nombreMomento = etiquetas.momentoComida[momento];
  const totales = totalesDelPlato(items);
  const faltan = preguntasPendientes(resultado.preguntas, respuestas);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    const r = await confirmarComida(foto.id, fechaInicial, momento, itemsParaConfirmar(items));
    if (r.ok) {
      router.dismissTo({ pathname: "/nutricion", params: { fecha: fechaInicial } });
      refrescar();
      return;
    }
    setGuardando(false);
    setError(r.mensaje);
  };

  const descartar = async () => {
    const r = await descartarFoto(foto.id, foto.ruta);
    setDescartando(false);
    if (r.ok) {
      router.dismissTo("/nutricion");
      refrescar();
    } else setError(r.mensaje);
  };

  const responder = (clave: ClaveOculto, si: boolean) => {
    setRespuestas((r) => ({ ...r, [clave]: si }));
    if (si) setBusqueda(t(PREGUNTAS[clave].busqueda));
  };

  const sumar = (alimento: AlimentoEncontrado) => {
    const item = itemDeAlimento(`sumado-${Date.now()}-${items.length}`, alimento, alimento.porciones[0]?.gramos ?? 100);
    setItems((l) => [...l, item]);
    setBusqueda(null);
    setEditando(item);
  };

  return (
    <PantallaEjercicios testID="pantalla-foto-resultado">
      <Barra titulo={t("fotoPlato.revisarTitulo")} icono="chevron-left" />
      <ConPie
        pie={
          <Boton
            etiqueta={
              faltan === 0
                ? t("fotoPlato.guardar", { momento: nombreMomento })
                : faltan === 1
                  ? t("fotoPlato.faltaUna")
                  : t("fotoPlato.faltan", { n: faltan })
            }
            etiquetaCargando={t("fotoPlato.guardando")}
            cargando={guardando}
            grande
            disabled={faltan > 0 || items.length === 0 || !conectado}
            onPress={() => void guardar()}
            testID="guardar-plato"
          />
        }
      >
        <Imagen uri={url} alto={140} />
        {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} testID="sin-conexion" /> : null}
        {error ? <Aviso tono="error" titulo={t("diario.errorGuardarTitulo")} texto={error} testID="error-guardar" /> : null}
        <Aviso titulo={t("fotoPlato.estimacionTitulo")} texto={t("fotoPlato.estimacionTexto")} testID="aviso-estimacion" />
        <Tarjeta>
          <EtiquetaSeccion>{t("fotoPlato.total")}</EtiquetaSeccion>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space1 }}>
            <Texto tamanio="3xl" peso="bold" testID="total-kcal">{formatoKcal(Math.round(totales.kcal))}</Texto>
            <Texto tamanio="sm" tono="muted">{t("nutricion.kcal")}</Texto>
          </View>
          <View style={{ flexDirection: "row", gap: tokens.space2 }}>
            {(["proteinas", "carbohidratos", "grasas"] as const).map((macro) => (
              <View key={macro} style={{ flex: 1, padding: tokens.space2, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2 }}>
                <Texto tamanio="xs" tono="muted">{t(`fotoPlato.${macro}`)}</Texto>
                <Texto peso="bold" testID={`total-${macro}`}>{t("fotoPlato.gramos", { gramos: formatoDecimal(totales[macro]) })}</Texto>
              </View>
            ))}
          </View>
        </Tarjeta>

        {items.length === 0 ? (
          <Texto tamanio="sm" tono="muted" centrado testID="sin-items">{t("fotoPlato.sinAlimentos")}</Texto>
        ) : (
          <Lista testID="items-del-plato">
            {items.map((item, i) => (
              <View
                key={item.clave}
                style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2, minHeight: tokens.touchPrimary, paddingLeft: tokens.space4, paddingRight: tokens.space2, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: tokens.colorBorder }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("fotoPlato.editar", { nombre: item.nombre })}
                  onPress={() => setEditando(item)}
                  testID={`item-${i}`}
                  style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: tokens.space2, paddingVertical: tokens.space2 }}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Texto tamanio="sm" peso="semibold">{item.nombre}</Texto>
                    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: tokens.space1 }}>
                      <Texto tamanio="xs" tono="muted">{t("fotoPlato.gramos", { gramos: formatoDecimal(item.gramos) })}</Texto>
                      {item.estimado ? <Chip texto={t("fotoPlato.estimadoIa")} /> : null}
                    </View>
                  </View>
                  <Texto peso="bold">{formatoKcal(Math.round(item.kcal))}</Texto>
                </Pressable>
                <BotonIcono
                  icono="close"
                  etiqueta={t("fotoPlato.quitar", { nombre: item.nombre })}
                  onPress={() => setItems((l) => l.filter((x) => x.clave !== item.clave))}
                  testID={`quitar-${i}`}
                />
              </View>
            ))}
          </Lista>
        )}
        <Boton etiqueta={t("fotoPlato.agregarAlimento")} variante="secundario" icono="plus" onPress={() => setBusqueda("")} testID="agregar-al-plato" />

        <Tarjeta>
          <EtiquetaSeccion>{t("fotoPlato.invisibleTitulo")}</EtiquetaSeccion>
          {resultado.preguntas.map((p) => (
            <View key={p.clave} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2 }} testID={`pregunta-${p.clave}`}>
              <View style={{ flexShrink: 1, gap: tokens.space1, alignItems: "flex-start" }}>
                <Texto tamanio="sm" peso="semibold">{t(PREGUNTAS[p.clave].texto)}</Texto>
                {p.destacada ? <Chip texto={t("fotoPlato.probable")} acento /> : null}
              </View>
              <SelectorSegmentado<"no" | "si" | "">
                etiqueta={t(PREGUNTAS[p.clave].texto)}
                opciones={[
                  { valor: "no", etiqueta: t("fotoPlato.no"), etiquetaAccesible: `${t(PREGUNTAS[p.clave].texto)} ${t("fotoPlato.no")}` },
                  { valor: "si", etiqueta: t("fotoPlato.si"), etiquetaAccesible: `${t(PREGUNTAS[p.clave].texto)} ${t("fotoPlato.si")}` },
                ]}
                seleccionado={respuestas[p.clave] === undefined ? "" : respuestas[p.clave] ? "si" : "no"}
                onCambio={(v) => responder(p.clave, v === "si")}
              />
            </View>
          ))}
        </Tarjeta>

        <View style={{ gap: tokens.space2 }}>
          <Texto tamanio="sm" peso="semibold">{t("fotoPlato.guardarEn")}</Texto>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
            {MOMENTOS_COMIDA.map((m) => (
              <ChipOpcion key={m} texto={etiquetas.momentoComida[m]} elegido={m === momento} onPress={() => setMomento(m)} />
            ))}
          </View>
        </View>
        {conFoto.data ? (
          <Aviso
            tono="advertencia"
            titulo={t("fotoPlato.yaTieneFotoTitulo", { momento: nombreMomento })}
            texto={t("fotoPlato.yaTieneFotoTexto")}
            testID="ya-tiene-foto"
          />
        ) : null}
        <Boton etiqueta={t("fotoPlato.descartar")} variante="fantasma" disabled={!conectado} onPress={() => setDescartando(true)} testID="descartar-foto" />
      </ConPie>

      {editando ? (
        <HojaGramos
          key={editando.clave}
          item={editando}
          onCerrar={() => setEditando(null)}
          onListo={(nuevo) => {
            setItems((l) => l.map((x) => (x.clave === nuevo.clave ? nuevo : x)));
            setEditando(null);
          }}
        />
      ) : null}
      {busqueda !== null ? <SumarAlPlato inicial={busqueda} onElegir={sumar} onCerrar={() => setBusqueda(null)} /> : null}
      <Dialogo
        visible={descartando}
        titulo={t("fotoPlato.descartarTitulo")}
        texto={t("fotoPlato.descartarTexto")}
        confirmar={t("fotoPlato.descartarConfirmar")}
        onConfirmar={() => void descartar()}
        onCancelar={() => setDescartando(false)}
      />
    </PantallaEjercicios>
  );
}

function HojaGramos({ item, onListo, onCerrar }: { item: ItemBorrador; onListo: (i: ItemBorrador) => void; onCerrar: () => void }) {
  const [texto, setTexto] = useState(String(item.gramos).replace(".", ","));
  const gramos = Number(texto.replace(",", ".").trim());
  const valido = texto.trim() !== "" && Number.isFinite(gramos) && gramos >= 1 && gramos <= GRAMOS_MAXIMOS_ITEM;
  const vista = valido ? conGramos(item, gramos) : null;
  return (
    <Hoja
      visible
      onCerrar={onCerrar}
      titulo={item.nombre}
      testID="hoja-gramos"
      pie={<Boton etiqueta={t("fotoPlato.listo")} grande disabled={!vista} onPress={() => vista && onListo(vista)} testID="listo-gramos" />}
    >
      <CampoTexto
        etiqueta={t("diario.cantidad")}
        value={texto}
        onChangeText={setTexto}
        keyboardType="decimal-pad"
        accesorio={<Texto tono="muted">g</Texto>}
        error={valido ? undefined : t("diario.errorGramos")}
        testID="campo-gramos"
      />
      <Valores
        kcal={Math.round(vista?.kcal ?? 0)}
        proteinasG={vista?.proteinas ?? 0}
        carbohidratosG={vista?.carbohidratos ?? 0}
        grasasG={vista?.grasas ?? 0}
      />
    </Hoja>
  );
}

function SumarAlPlato({ inicial, onElegir, onCerrar }: { inicial: string; onElegir: (a: AlimentoEncontrado) => void; onCerrar: () => void }) {
  const { tokens } = useApariencia();
  const [texto, setTexto] = useState(inicial);
  const busqueda = useBusqueda(texto);
  return (
    <Modal visible animationType="slide" onRequestClose={onCerrar}>
      <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: tokens.colorBg }} testID="sumar-al-plato">
        <BarraNavegacion
          titulo={t("fotoPlato.sumarTitulo")}
          izquierda={<BotonIcono icono="close" etiqueta={t("fotoPlato.cerrar")} onPress={onCerrar} testID="cerrar-busqueda" />}
        />
        <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }} keyboardShouldPersistTaps="handled">
          <Buscador valor={texto} onCambio={setTexto} placeholder={t("diario.buscarPlaceholder")} etiquetaLimpiar={t("diario.limpiarBusqueda")} testID="buscar-para-plato" />
          {!busqueda.activa ? null : busqueda.isPending ? (
            <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("diario.buscando")} />
          ) : busqueda.error ? (
            <Aviso tono="error" texto={t("diario.errorBusqueda")} />
          ) : busqueda.data && busqueda.data.length > 0 ? (
            <Lista>
              {busqueda.data.map((a, i) => (
                <FilaLista
                  key={a.id}
                  primera={i === 0}
                  titulo={a.marca ? `${a.nombre} · ${a.marca}` : a.nombre}
                  detalle={t("diario.fuenteOtra", { kcal: formatoKcal(a.kcal100g) })}
                  onPress={() => onElegir(a)}
                  testID={`plato-resultado-${a.id}`}
                />
              ))}
            </Lista>
          ) : (
            <Texto tono="muted" centrado>{t("diario.sinResultados", { texto: texto.trim() })}</Texto>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
