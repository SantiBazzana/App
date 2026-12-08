import { vistaPreviaItem } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Modal, Platform, ScrollView, TextInput, View, type TextStyle } from "react-native";
import { Aviso, CampoTexto, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { Buscador, EncabezadoSeccion, FilaLista, Lista, Valores } from "@/componentes/nutricion/Lista";
import { ConPie } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useBusqueda } from "@/estado/diario";
import { useDarDeBaja, useGuardarReceta, useReceta } from "@/estado/propios";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal, paramsDelMomento, TEXTO_MINIMO, type AlimentoEncontrado } from "@/lib/diario";
import {
  leerNumero,
  MAX_GRAMOS_INGREDIENTE,
  MAX_INGREDIENTES,
  MAX_PORCIONES_RECETA,
  textoCampo,
  validarReceta,
  type IngredienteEnEdicion,
  type RecetaCompleta,
} from "@/lib/propios";
import { useApariencia } from "@/tema/apariencia";

/**
 * Receta (C-24, D2 y D5, mockup 7, 8 y 12): nombre, porciones (1 a 100) e ingredientes en gramos,
 * con lo que da cada porción mientras se edita. Con `id` edita y permite dar de baja. Creada desde
 * Agregar (`desde=agregar`), al guardar abre su detalle para sumarla a la comida.
 */

const SIN_CONTORNO_WEB = { outlineStyle: "none", outlineWidth: 0 } as unknown as TextStyle;

/** Buscar un alimento (catálogo o propio) y cargar sus gramos (mockup 8). */
function ElegirIngrediente({ visible, onCerrar, onElegir }: { visible: boolean; onCerrar: () => void; onElegir: (i: IngredienteEnEdicion) => void }) {
  const { tokens } = useApariencia();
  const [texto, setTexto] = useState("");
  const busqueda = useBusqueda(texto);
  const [elegido, setElegido] = useState<AlimentoEncontrado | null>(null);
  const [gramos, setGramos] = useState("100");
  const g = leerNumero(gramos);
  const gramosOk = g !== null && !Number.isNaN(g) && g > 0 && g <= MAX_GRAMOS_INGREDIENTE;

  const cerrar = () => {
    setTexto("");
    setElegido(null);
    onCerrar();
  };
  const elegir = (a: AlimentoEncontrado) => {
    setElegido(a);
    setGramos(textoCampo(a.porciones[0]?.gramos ?? 100));
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={cerrar}>
      <PantallaEjercicios testID="elegir-ingrediente">
        <BarraNavegacion titulo={t("propios.agregarIngrediente")} izquierda={<BotonIcono icono="close" etiqueta={t("propios.cerrar")} onPress={cerrar} />} />
        <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }} keyboardShouldPersistTaps="handled">
          <Buscador valor={texto} onCambio={setTexto} placeholder={t("propios.buscarIngrediente")} etiquetaLimpiar={t("diario.limpiarBusqueda")} testID="buscar-ingrediente" />
          {texto.trim().length < TEXTO_MINIMO ? (
            <Texto tamanio="sm" tono="muted">{t("propios.escribiParaBuscar")}</Texto>
          ) : busqueda.isPending || busqueda.pedido !== texto.trim() ? (
            <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("diario.buscando")} />
          ) : busqueda.data && busqueda.data.length > 0 ? (
            <Lista>
              {busqueda.data.map((a, i) => (
                <FilaLista
                  key={a.id}
                  primera={i === 0}
                  titulo={a.marca ? `${a.nombre} · ${a.marca}` : a.nombre}
                  detalle={t("diario.resumenFila", { cantidad: "100 g", kcal: formatoKcal(a.kcal100g) })}
                  onPress={() => elegir(a)}
                  derecha={null}
                  testID={`ingrediente-${a.id}`}
                />
              ))}
            </Lista>
          ) : (
            <Texto tono="muted" centrado>{t("diario.sinResultados", { texto: texto.trim() })}</Texto>
          )}
        </ScrollView>
        {elegido ? (
          <View style={{ padding: tokens.space4, gap: tokens.space3, borderTopWidth: 1, borderTopColor: tokens.colorBorder, backgroundColor: tokens.colorSurface }} testID="hoja-ingrediente">
            <Texto tamanio="xl" peso="bold">{elegido.nombre}</Texto>
            <Texto tamanio="xs" tono="subtle">{t("diario.fuenteOtra", { kcal: formatoKcal(elegido.kcal100g) })}</Texto>
            <CampoTexto
              etiqueta={t("propios.cantidadEnReceta")}
              value={gramos}
              onChangeText={setGramos}
              keyboardType="decimal-pad"
              accesorio={<Texto tamanio="sm" tono="muted">g</Texto>}
              error={gramosOk ? undefined : t("propios.errorGramosIngrediente")}
              testID="gramos-ingrediente"
            />
            {gramosOk ? <Texto tamanio="sm" tono="muted">{t("propios.kcalEnReceta", { kcal: formatoKcal(vistaPreviaItem(elegido, { gramos: g }).kcal) })}</Texto> : null}
            <Boton
              etiqueta={t("propios.agregarAReceta")}
              grande
              disabled={!gramosOk}
              onPress={() => {
                onElegir({
                  alimentoId: elegido.id,
                  nombre: elegido.nombre,
                  gramos,
                  kcal100g: elegido.kcal100g,
                  proteinas100g: elegido.proteinas100g,
                  carbohidratos100g: elegido.carbohidratos100g,
                  grasas100g: elegido.grasas100g,
                });
                cerrar();
              }}
              testID="agregar-a-receta"
            />
          </View>
        ) : null}
      </PantallaEjercicios>
    </Modal>
  );
}

function Editor({ receta, desde, fecha, momento }: { receta: RecetaCompleta | null; desde: string | undefined; fecha: string; momento: string }) {
  const { tokens, texto: escala } = useApariencia();
  const conectado = useHayRed();
  const guardar = useGuardarReceta();
  const baja = useDarDeBaja();
  const [nombre, setNombre] = useState(receta?.nombre ?? "");
  const [porciones, setPorciones] = useState(receta?.porciones ?? 1);
  const [ingredientes, setIngredientes] = useState<IngredienteEnEdicion[]>(() => (receta?.lista ?? []).map((i) => ({ ...i, gramos: textoCampo(i.gramos) })));
  const [eligiendo, setEligiendo] = useState(false);
  const [intentado, setIntentado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const v = validarReceta(nombre, porciones, ingredientes, receta?.id);

  const alGuardar = async () => {
    setIntentado(true);
    setError(null);
    if (!v.datos) return;
    const r = await guardar.mutateAsync(v.datos);
    if (!r.ok) {
      setError(r.mensaje);
      return;
    }
    if (desde === "agregar") router.replace({ pathname: "/nutricion/detalle-receta", params: { fecha, momento, recetaId: r.dato } });
    else volver("/nutricion/mis-alimentos");
  };

  const alDarDeBaja = async () => {
    if (!receta) return;
    setError(null);
    const r = await baja.mutateAsync({ tipo: "receta", id: receta.id });
    if (r.ok) volver("/nutricion/mis-alimentos");
    else setError(r.mensaje);
  };

  const cambiarGramos = (indice: number, valor: string) => setIngredientes((l) => l.map((x, i) => (i === indice ? { ...x, gramos: valor } : x)));

  return (
    <>
      <ConPie
        pie={
          <>
            <Boton
              etiqueta={receta ? t("propios.guardarCambios") : t("propios.guardar")}
              etiquetaCargando={t("propios.guardando")}
              cargando={guardar.isPending}
              grande
              disabled={!conectado}
              onPress={() => void alGuardar()}
              testID="guardar-receta"
            />
            {!conectado ? <Boton etiqueta={t("diario.reintentar")} variante="fantasma" onPress={() => void alGuardar()} testID="reintentar" /> : null}
            {receta ? <Boton etiqueta={t("propios.darDeBaja")} variante="peligro" disabled={!conectado || baja.isPending} onPress={() => void alDarDeBaja()} testID="dar-de-baja" /> : null}
          </>
        }
      >
        {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("propios.sinConexionTexto")} testID="sin-conexion" /> : null}
        {error ? <Aviso tono="error" titulo={t("propios.errorGuardarTitulo")} texto={error} testID="error-guardar" /> : null}
        <CampoTexto etiqueta={t("propios.nombre")} value={nombre} onChangeText={setNombre} error={intentado && v.errorNombre ? v.errorNombre : undefined} testID="campo-nombre-receta" />
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
          <View style={{ flex: 1 }}>
            <Texto tamanio="sm" peso="semibold">{t("propios.porciones")}</Texto>
            <Texto tamanio="xs" tono="muted">{t("propios.porcionesAyuda")}</Texto>
          </View>
          <BotonIcono icono="minus" etiqueta={t("propios.menosPorciones")} onPress={() => setPorciones((p) => Math.max(1, p - 1))} disabled={porciones <= 1} testID="menos-porciones" />
          <Texto tamanio="xl" peso="bold" testID="porciones" style={{ minWidth: 32, textAlign: "center" }}>{String(porciones)}</Texto>
          <BotonIcono icono="plus" etiqueta={t("propios.masPorciones")} onPress={() => setPorciones((p) => Math.min(MAX_PORCIONES_RECETA, p + 1))} disabled={porciones >= MAX_PORCIONES_RECETA} testID="mas-porciones" />
        </View>
        <EncabezadoSeccion titulo={t("propios.ingredientesTitulo", { n: ingredientes.length })} />
        <Lista testID="ingredientes">
          {ingredientes.map((ing, i) => {
            const g = leerNumero(ing.gramos);
            const invalido = v.gramosInvalidos.includes(i);
            const kcal = !invalido && g !== null ? vistaPreviaItem(ing, { gramos: g }).kcal : null;
            return (
              <View
                key={`${ing.alimentoId}-${i}`}
                style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2, minHeight: tokens.touchPrimary, paddingLeft: tokens.space4, paddingRight: tokens.space2, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: tokens.colorBorder }}
              >
                <View style={{ flex: 1, minWidth: 0, paddingVertical: tokens.space2 }}>
                  <Texto tamanio="sm" peso="semibold" numberOfLines={2}>{ing.nombre}</Texto>
                  <Texto tamanio="xs" tono="muted">{kcal === null ? "—" : `${formatoKcal(kcal)} ${t("diario.vistaKcal")}`}</Texto>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    width: 92,
                    minHeight: tokens.touchMin,
                    paddingHorizontal: tokens.space2,
                    borderRadius: tokens.radiusMd,
                    borderWidth: 1,
                    borderColor: invalido ? tokens.colorDanger : tokens.colorBorder,
                    backgroundColor: tokens.colorSurface2,
                  }}
                >
                  <TextInput
                    accessibilityLabel={t("propios.gramosDe", { nombre: ing.nombre })}
                    testID={`gramos-${i}`}
                    value={ing.gramos}
                    onChangeText={(valor) => cambiarGramos(i, valor)}
                    keyboardType="decimal-pad"
                    style={[{ flex: 1, minWidth: 0, minHeight: tokens.touchMin, color: tokens.colorText, fontSize: escala.textMd, textAlign: "right", fontVariant: ["tabular-nums"] }, Platform.OS === "web" ? SIN_CONTORNO_WEB : null]}
                  />
                  <Texto tamanio="xs" tono="muted"> g</Texto>
                </View>
                <BotonIcono icono="close" etiqueta={t("propios.quitarIngrediente", { nombre: ing.nombre })} onPress={() => setIngredientes((l) => l.filter((_, x) => x !== i))} testID={`quitar-${i}`} />
              </View>
            );
          })}
          <View style={{ borderTopWidth: ingredientes.length === 0 ? 0 : 1, borderTopColor: tokens.colorBorder }}>
            <Boton etiqueta={t("propios.agregarIngrediente")} variante="fantasma" disabled={ingredientes.length >= MAX_INGREDIENTES} onPress={() => setEligiendo(true)} testID="agregar-ingrediente" />
          </View>
        </Lista>
        {intentado && v.errorIngredientes ? <Texto tamanio="sm" peso="semibold" tono="peligro" testID="error-ingredientes">{v.errorIngredientes}</Texto> : null}
        {v.gramosInvalidos.length > 0 ? <Texto tamanio="sm" tono="peligro">{t("propios.errorGramosIngrediente")}</Texto> : null}
        <View style={{ gap: tokens.space2, padding: tokens.space3, borderRadius: tokens.radiusLg, backgroundColor: tokens.brandAccentSoft }} testID="por-porcion">
          <EtiquetaSeccion>{t("propios.cadaPorcion", { gramos: formatoDecimal(v.totales.gramosPorcion) })}</EtiquetaSeccion>
          <Valores {...v.totales} fondo={tokens.colorSurface} />
        </View>
      </ConPie>
      <ElegirIngrediente visible={eligiendo} onCerrar={() => setEligiendo(false)} onElegir={(i) => setIngredientes((l) => [...l, i])} />
    </>
  );
}

export default function RecetaPantalla() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ id?: string; desde?: string; fecha?: string; momento?: string }>();
  const { fecha, momento } = paramsDelMomento(params);
  const id = params.id ?? null;
  const receta = useReceta(id);

  let contenido;
  if (id && receta.isPending) {
    contenido = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={tokens.brandAccent} />
      </View>
    );
  } else if (id && !receta.data) {
    contenido = (
      <View style={{ padding: tokens.space4 }}>
        <Aviso tono="error" texto={t("propios.recetaNoDisponible")} testID="no-disponible" />
      </View>
    );
  } else {
    contenido = <Editor receta={receta.data ?? null} desde={params.desde} fecha={fecha} momento={momento} />;
  }

  return (
    <PantallaEjercicios testID="pantalla-receta">
      <BarraNavegacion titulo={id ? t("propios.editarReceta") : t("propios.nuevaReceta")} respaldo="/nutricion/mis-alimentos" />
      {contenido}
    </PantallaEjercicios>
  );
}
