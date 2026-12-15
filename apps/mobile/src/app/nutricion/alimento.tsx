import { etiquetas, vistaPreviaItem, type ValoresPor100g } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, View } from "react-native";
import { Aviso, CampoTexto, SelectorSegmentado } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EstrellaFavorito } from "@/componentes/nutricion/Favorito";
import { ConPie } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAgregar, useAlimento, useBorrarItem, useDia, useEditarItem } from "@/estado/diario";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal, paramsDelMomento, textoPorciones, type ItemDiario, type Porcion, type Resultado } from "@/lib/diario";
import { fechaCorta, hoyIso, sumarDias } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/**
 * Detalle del alimento (C-23, D5, mockup 7, 8, 10 y 11): porción casera de a ½ o gramos, con la
 * vista previa antes de guardar. Con `itemId` edita un ítem del diario y permite borrarlo.
 */

type Modo = "porcion" | "gramos";

const URL_OPEN_FOOD_FACTS = "https://world.openfoodfacts.org";

const PASO = 0.5;
const MAX_PORCIONES = 100;
const MAX_GRAMOS = 5000;

/** "180" o "180,5" → número; null si no es un número de 1 a 5000 g. */
function leerGramos(texto: string): number | null {
  const n = Number(texto.replace(",", ".").trim());
  return texto.trim() && Number.isFinite(n) && n >= 1 && n <= MAX_GRAMOS ? n : null;
}

function etiquetaDia(fecha: string): string {
  const hoy = hoyIso();
  if (fecha === hoy) return t("diario.hoy").toLowerCase();
  if (fecha === sumarDias(hoy, -1)) return t("diario.ayer").toLowerCase();
  return fechaCorta(`${fecha}T12:00:00`);
}

function Chip({ texto, elegido, onPress }: { texto: string; elegido: boolean; onPress: () => void }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: elegido }}
      accessibilityLabel={texto}
      onPress={onPress}
      style={{
        minHeight: tokens.touchMin,
        justifyContent: "center",
        paddingHorizontal: tokens.space3,
        borderRadius: tokens.radiusFull,
        borderWidth: 1,
        borderColor: elegido ? tokens.brandAccent : tokens.colorBorder,
        backgroundColor: elegido ? tokens.brandAccentSoft : tokens.colorSurface,
      }}
    >
      <Texto tamanio="sm" peso="semibold" tono={elegido ? "acento" : "normal"}>{texto}</Texto>
    </Pressable>
  );
}

function Vista({ alimento, gramos }: { alimento: ValoresPor100g; gramos: number | null }) {
  const { tokens } = useApariencia();
  const v = gramos === null ? null : vistaPreviaItem(alimento, { gramos });
  const celdas: [string, string, string][] = [
    ["kcal", v ? formatoDecimal(v.kcal) : "—", t("diario.vistaKcal")],
    ["proteinas", v ? formatoDecimal(v.proteinasG) : "—", t("diario.vistaProteinas")],
    ["carbohidratos", v ? formatoDecimal(v.carbohidratosG) : "—", t("diario.vistaCarbohidratos")],
    ["grasas", v ? formatoDecimal(v.grasasG) : "—", t("diario.vistaGrasas")],
  ];
  return (
    <View style={{ flexDirection: "row", gap: tokens.space2 }} accessibilityLiveRegion="polite">
      {celdas.map(([clave, valor, etiqueta]) => (
        <View key={clave} accessible accessibilityLabel={`${valor} ${etiqueta}`} style={{ flex: 1, alignItems: "center", paddingVertical: tokens.space2, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2 }}>
          <Texto tamanio="lg" peso="bold" testID={`vista-${clave}`}>{valor}</Texto>
          <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
        </View>
      ))}
    </View>
  );
}

/** Estado inicial: el del ítem que se edita, o la primera porción (o 100 g si no tiene). */
function inicial(porciones: readonly Porcion[], item: ItemDiario | null): { modo: Modo; porcionId: string | null; cantidad: number; gramos: string } {
  if (item && item.porcionId && item.cantidadPorciones !== null) {
    return { modo: "porcion", porcionId: item.porcionId, cantidad: item.cantidadPorciones, gramos: item.gramos === null ? "" : String(item.gramos) };
  }
  if (item && item.gramos !== null) return { modo: "gramos", porcionId: porciones[0]?.id ?? null, cantidad: 1, gramos: String(item.gramos) };
  const p = porciones[0];
  return p ? { modo: "porcion", porcionId: p.id, cantidad: 1, gramos: "" } : { modo: "gramos", porcionId: null, cantidad: 1, gramos: "100" };
}

function Formulario({
  alimentoId,
  nombre,
  fuente,
  alimento,
  porciones,
  item,
  fecha,
  momento,
}: {
  alimentoId: string;
  nombre: string;
  fuente: string;
  alimento: ValoresPor100g;
  porciones: Porcion[];
  item: ItemDiario | null;
  fecha: string;
  momento: ItemDiario["momento"];
}) {
  const { tokens } = useApariencia();
  const conectado = useHayRed();
  const nombreMomento = etiquetas.momentoComida[momento];
  const agregar = useAgregar(fecha, momento);
  const editar = useEditarItem(fecha);
  const borrar = useBorrarItem(fecha);
  const [estado, setEstado] = useState(() => inicial(porciones, item));
  const [error, setError] = useState<string | null>(null);
  const [errorGramos, setErrorGramos] = useState(false);

  const porcion = porciones.find((p) => p.id === estado.porcionId) ?? null;
  const conPorciones = porciones.length > 0;
  const modo: Modo = conPorciones ? estado.modo : "gramos";
  const gramos =
    modo === "porcion" && porcion ? vistaPreviaItem(alimento, { porcionGramos: porcion.gramos, cantidad: estado.cantidad }).gramos : leerGramos(estado.gramos);
  const guardando = agregar.isPending || editar.isPending;

  const guardar = async () => {
    setError(null);
    if (modo === "gramos" && leerGramos(estado.gramos) === null) {
      setErrorGramos(true);
      return;
    }
    const cantidad =
      modo === "porcion" && porcion
        ? { porcionId: porcion.id, cantidadPorciones: estado.cantidad }
        : { gramos: leerGramos(estado.gramos)! };
    let r: Resultado;
    if (item) r = await editar.mutateAsync({ itemId: item.id, cambio: cantidad });
    else r = await agregar.mutateAsync({ alimentoId, ...cantidad });
    if (r.ok) router.dismissTo("/nutricion");
    else setError(r.mensaje);
  };

  const cambiarCantidad = (delta: number) =>
    setEstado((e) => ({ ...e, cantidad: Math.min(MAX_PORCIONES, Math.max(PASO, e.cantidad + delta)) }));

  return (
    <ConPie
      pie={
        <>
          <Boton
            etiqueta={item ? t("diario.guardarCambios") : t("diario.agregarA", { momento: nombreMomento })}
            etiquetaCargando={t("diario.guardando")}
            cargando={guardando}
            grande
            disabled={!conectado}
            onPress={() => void guardar()}
            testID="guardar-item"
          />
          {!conectado ? <Boton etiqueta={t("diario.reintentar")} variante="fantasma" onPress={() => void guardar()} testID="reintentar" /> : null}
          {item ? (
            <Boton
              etiqueta={t("diario.borrar")}
              variante="fantasma"
              disabled={!conectado}
              onPress={() => {
                borrar(item);
                router.dismissTo("/nutricion");
              }}
              testID="borrar-item"
            />
          ) : null}
        </>
      }
    >
      {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} testID="sin-conexion" /> : null}
      {error ? <Aviso tono="error" titulo={t("diario.errorGuardarTitulo")} texto={error} testID="error-guardar" /> : null}
      <View style={{ gap: tokens.space1 }}>
        <Texto tamanio="xl" peso="bold" accessibilityRole="header">{nombre}</Texto>
        <Texto tamanio="xs" tono="subtle">
          {item
            ? t("diario.enMomento", { momento: nombreMomento, dia: etiquetaDia(fecha) })
            : fuente === "plataforma"
              ? t("diario.fuentePlataforma")
              : fuente === "open_food_facts"
                ? t("codigoBarras.fuenteDelDetalle", { kcal: formatoKcal(alimento.kcal100g) })
              : fuente === "usda"
                ? t("diario.fuenteUsda", { kcal: formatoKcal(alimento.kcal100g) })
                : t("diario.fuenteOtra", { kcal: formatoKcal(alimento.kcal100g) })}
        </Texto>
      </View>
      {conPorciones ? (
        <SelectorSegmentado<Modo>
          etiqueta={t("diario.cantidad")}
          seleccionado={modo}
          onCambio={(m) =>
            setEstado((e) => ({ ...e, modo: m, gramos: m === "gramos" && !e.gramos && gramos !== null ? String(gramos) : e.gramos }))
          }
          opciones={[
            { valor: "porcion", etiqueta: t("diario.porcion") },
            { valor: "gramos", etiqueta: t("diario.porGramos") },
          ]}
        />
      ) : null}
      {modo === "porcion" && porcion ? (
        <>
          <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
            {porciones.map((p) => (
              <Chip
                key={p.id}
                texto={t("diario.porcionChip", { nombre: p.nombre.charAt(0).toUpperCase() + p.nombre.slice(1), gramos: formatoDecimal(p.gramos) })}
                elegido={p.id === porcion.id}
                onPress={() => setEstado((e) => ({ ...e, porcionId: p.id }))}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
            <BotonIcono icono="minus" etiqueta={t("diario.menos")} onPress={() => cambiarCantidad(-PASO)} disabled={estado.cantidad <= PASO} testID="menos" />
            <Texto tamanio="2xl" peso="bold" centrado style={{ flex: 1 }} testID="cantidad">{textoPorciones(estado.cantidad)}</Texto>
            <BotonIcono icono="plus" etiqueta={t("diario.mas")} onPress={() => cambiarCantidad(PASO)} disabled={estado.cantidad >= MAX_PORCIONES} testID="mas" />
          </View>
          <Texto tamanio="sm" tono="muted" centrado testID="gramos-porcion">
            {t("diario.deAMedio", { gramos: formatoDecimal(gramos ?? 0) })}
          </Texto>
        </>
      ) : (
        <CampoTexto
          etiqueta={t("diario.cantidad")}
          testID="campo-gramos"
          value={estado.gramos}
          onChangeText={(v) => {
            setErrorGramos(false);
            setEstado((e) => ({ ...e, gramos: v }));
          }}
          keyboardType="decimal-pad"
          accesorio={<Texto tamanio="sm" tono="muted">g</Texto>}
          error={errorGramos ? t("diario.errorGramos") : undefined}
        />
      )}
      <Vista alimento={alimento} gramos={gramos} />
      {fuente === "open_food_facts" ? (
        // Licencia ODbL: se atribuye la fuente y se avisa que nadie la verificó (C-45, RN-AL-02).
        <Texto tamanio="xs" tono="muted" accessibilityRole="link" onPress={() => void Linking.openURL(URL_OPEN_FOOD_FACTS)} testID="atribucion-off">
          {t("codigoBarras.atribucion", { fuente: t("codigoBarras.fuenteOff") })}
        </Texto>
      ) : null}
    </ConPie>
  );
}

/** Ítem de carga rápida: no tiene porciones; solo se puede borrar. */
function ItemRapido({ item, fecha }: { item: ItemDiario; fecha: string }) {
  const { tokens } = useApariencia();
  const conectado = useHayRed();
  const borrar = useBorrarItem(fecha);
  return (
    <ConPie
      pie={
        <Boton
          etiqueta={t("diario.borrar")}
          variante="fantasma"
          disabled={!conectado}
          onPress={() => {
            borrar(item);
            router.dismissTo("/nutricion");
          }}
          testID="borrar-item"
        />
      }
    >
      <View style={{ gap: tokens.space1 }}>
        <Texto tamanio="xl" peso="bold" accessibilityRole="header">{item.nombre}</Texto>
        <Texto tamanio="xs" tono="subtle">{t("diario.enMomento", { momento: etiquetas.momentoComida[item.momento], dia: etiquetaDia(fecha) })}</Texto>
      </View>
      <Vista alimento={{ kcal100g: item.kcal, proteinas100g: item.proteinasG, carbohidratos100g: item.carbohidratosG, grasas100g: item.grasasG }} gramos={100} />
    </ConPie>
  );
}

export default function DetalleAlimento() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ fecha?: string; momento?: string; alimentoId?: string; itemId?: string }>();
  const { fecha, momento } = paramsDelMomento(params);
  const dia = useDia(fecha);
  const item = params.itemId ? (dia.data?.find((i) => i.id === params.itemId) ?? null) : null;
  const alimentoId = item ? item.alimentoId : (params.alimentoId ?? null);
  const alimento = useAlimento(alimentoId);

  const barra = <BarraNavegacion respaldo="/nutricion" derecha={<EstrellaFavorito referencia={alimentoId ? { alimentoId } : null} />} />;
  const cargando = (params.itemId && dia.isPending) || (alimentoId !== null && alimento.isPending);

  let contenido;
  if (cargando) {
    contenido = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={tokens.brandAccent} />
      </View>
    );
  } else if (item && item.alimentoId === null) {
    contenido = <ItemRapido item={item} fecha={fecha} />;
  } else if (!alimento.data || (params.itemId && !item)) {
    contenido = (
      <View style={{ padding: tokens.space4 }}>
        <Aviso tono="error" texto={t("diario.noDisponible")} testID="no-disponible" />
      </View>
    );
  } else {
    contenido = (
      <Formulario
        alimentoId={alimentoId!}
        nombre={item?.nombre ?? alimento.data.nombre}
        fuente={alimento.data.fuente}
        alimento={alimento.data}
        porciones={alimento.data.porciones}
        item={item}
        fecha={fecha}
        momento={item?.momento ?? momento}
      />
    );
  }

  return (
    <PantallaEjercicios testID="pantalla-alimento">
      {barra}
      {contenido}
    </PantallaEjercicios>
  );
}
