import { MaterialCommunityIcons } from "@expo/vector-icons";
import { formatearDuracion, type TipoSerie, type UnidadPeso } from "@app/shared";
import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Platform, Pressable, TextInput, View, type TextStyle } from "react-native";
import { useAnterior } from "@/estado/offline";
import { t } from "@/i18n/t";
import {
  campoDe,
  columnasDe,
  etiquetasDeSeries,
  formatearAnterior,
  leerValor,
  valorEnCelda,
  type Columna,
} from "@/lib/sesion";
import type { CambiosSerie } from "@/offline/sesion-local";
import type { EjercicioLocal, SerieLocal } from "@/offline/tipos";
import { useApariencia } from "@/tema/apariencia";
import { Texto } from "../Texto";

const SIN_CONTORNO_WEB = { outlineStyle: "none", outlineWidth: 0 } as unknown as TextStyle;
const ANCHO_SERIE = 40;
const ANCHO_CHECK = 52;

/** Encabezado de una columna de valores, en la unidad del socio. */
function encabezado(columna: Columna, unidad: UnidadPeso): string {
  const u = t(`unidades.${unidad}`);
  return columna === "peso" || columna === "lastre" || columna === "asistencia"
    ? t(`sesion.columnas.${columna}`, { unidad: u })
    : t(`sesion.columnas.${columna}`);
}

export interface AccionesTarjeta {
  onOpciones: () => void;
  onOpcionesSerie: (serie: SerieLocal, etiqueta: string) => void;
  /** Guarda valores de una serie; rechaza si la capa offline no los acepta. */
  onGuardar: (serieId: string, cambios: CambiosSerie) => Promise<void>;
  onMarcar: (serie: SerieLocal, completada: boolean, etiqueta: string) => Promise<void>;
  onAgregarSerie: () => void;
}

/** Un ejercicio de la sesión: encabezado, nota, tabla de series y "Agregar serie" (D7, D8). */
export function TarjetaEjercicio({
  ejercicio,
  nombre,
  unidad,
  acciones,
}: {
  ejercicio: EjercicioLocal;
  nombre: string;
  unidad: UnidadPeso;
  acciones: AccionesTarjeta;
}) {
  const { tokens } = useApariencia();
  const anterior = useAnterior(ejercicio.ejercicioId);
  const [error, setError] = useState<string | null>(null);
  const columnas = columnasDe(ejercicio.tipoEjercicio);
  const etiquetas = etiquetasDeSeries(ejercicio.series.map((s) => s.tipoSerie));
  const descanso = ejercicio.descansoS != null && ejercicio.descansoS > 0 ? formatearDuracion(ejercicio.descansoS) : null;

  return (
    <View
      testID={`tarjeta-${ejercicio.id}`}
      style={{ backgroundColor: tokens.colorSurface, borderRadius: tokens.radiusLg, borderWidth: 1, borderColor: tokens.colorBorder, padding: tokens.space3 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, marginBottom: tokens.space1 }}>
        <View style={{ width: 40, height: 40, borderRadius: tokens.radiusMd, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
          <Texto peso="bold" tono="acento">{nombre.charAt(0).toUpperCase()}</Texto>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto peso="semibold" tono="acento" numberOfLines={1}>{nombre}</Texto>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            {descanso ? <MaterialCommunityIcons name="timer-outline" size={14} color={tokens.colorTextMuted} /> : null}
            <Texto tamanio="xs" tono="muted" testID={`descanso-${ejercicio.id}`}>{descanso ?? t("sesion.sinDescanso")}</Texto>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("sesion.opcionesEjercicio", { nombre })}
          onPress={acciones.onOpciones}
          testID={`opciones-${ejercicio.id}`}
          style={{ width: tokens.touchMin, height: tokens.touchMin, alignItems: "center", justifyContent: "center" }}
        >
          <MaterialCommunityIcons name="dots-horizontal" size={22} color={tokens.colorText} />
        </Pressable>
      </View>
      {ejercicio.nota ? (
        <Texto tamanio="xs" tono="muted" style={{ fontStyle: "italic", marginBottom: tokens.space1 }}>{ejercicio.nota}</Texto>
      ) : null}

      <View style={{ flexDirection: "row", alignItems: "center", paddingVertical: tokens.space1 }}>
        <Encabezado ancho={ANCHO_SERIE} texto={t("sesion.columnas.serie")} />
        <Encabezado texto={t("sesion.columnas.anterior")} />
        {columnas.map((c) => (
          <Encabezado key={c} texto={encabezado(c, unidad)} />
        ))}
        <View style={{ width: ANCHO_CHECK }} />
      </View>

      {ejercicio.series.map((serie, i) => (
        <FilaSerie
          key={serie.id}
          serie={serie}
          etiqueta={etiquetas[i] ?? String(serie.numero)}
          anterior={formatearAnterior(anterior.data?.[i], ejercicio.tipoEjercicio, unidad)}
          columnas={columnas}
          unidad={unidad}
          onError={setError}
          acciones={acciones}
        />
      ))}

      {error ? (
        <Texto tamanio="xs" tono="peligro" accessibilityRole="alert" testID={`error-${ejercicio.id}`} style={{ paddingHorizontal: tokens.space2, paddingBottom: tokens.space1 }}>
          {error}
        </Texto>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("sesion.agregarSerie")}
        onPress={acciones.onAgregarSerie}
        testID={`agregar-serie-${ejercicio.id}`}
        style={({ pressed }) => ({
          minHeight: tokens.touchMin,
          marginTop: tokens.space2,
          borderRadius: tokens.radiusMd,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: pressed ? tokens.colorSurface3 : tokens.colorSurface2,
        })}
      >
        <Texto peso="semibold">{t("sesion.agregarSerie")}</Texto>
      </Pressable>
    </View>
  );
}

function Encabezado({ texto, ancho }: { texto: string; ancho?: number }) {
  return (
    <Texto tamanio="xs" tono="subtle" peso="semibold" mayusculas centrado numberOfLines={1} style={ancho ? { width: ancho } : { flex: 1 }}>
      {texto}
    </Texto>
  );
}

const COLOR_TIPO: Record<TipoSerie, "setWarmup" | "setFailure" | "setDrop" | null> = {
  calentamiento: "setWarmup",
  fallo: "setFailure",
  drop: "setDrop",
  normal: null,
};

/** Una serie: número (abre sus opciones), Anterior, valores editables y el check. */
function FilaSerie({
  serie,
  etiqueta,
  anterior,
  columnas,
  unidad,
  onError,
  acciones,
}: {
  serie: SerieLocal;
  etiqueta: string;
  anterior: string;
  columnas: readonly Columna[];
  unidad: UnidadPeso;
  onError: (mensaje: string | null) => void;
  acciones: AccionesTarjeta;
}) {
  const { tokens } = useApariencia();
  // Lo escrito y todavía no guardado, por columna (D7: se guarda al salir del campo o con el check).
  const [borrador, setBorrador] = useState<Partial<Record<Columna, string>>>({});
  const colorTipo = COLOR_TIPO[serie.tipoSerie];

  /** Lee lo escrito; devuelve los cambios válidos y avisa del primero inválido. */
  const leerBorrador = (cuales: readonly Columna[]): CambiosSerie => {
    const cambios: CambiosSerie = {};
    for (const c of cuales) {
      const texto = borrador[c];
      if (texto === undefined || texto === valorEnCelda(serie, c, unidad)) continue;
      const leido = leerValor(texto, c, unidad);
      if (leido.ok) cambios[leido.campo] = leido.valor;
      else onError(t(`sesion.invalido.${leido.motivo}`, { n: etiqueta }));
    }
    return cambios;
  };

  const guardar = async (cuales: readonly Columna[]) => {
    const cambios = leerBorrador(cuales);
    if (Object.keys(cambios).length > 0) {
      try {
        await acciones.onGuardar(serie.id, cambios);
        onError(null);
      } catch {
        onError(t("sesion.invalido.generico"));
      }
    }
    setBorrador((b) => {
      const resto = { ...b };
      for (const c of cuales) delete resto[c];
      return resto;
    });
  };

  const marcar = async () => {
    if (!serie.completada) {
      await guardar(columnas);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    }
    await acciones.onMarcar(serie, !serie.completada, etiqueta);
  };

  return (
    <View
      testID={`serie-${serie.id}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        minHeight: tokens.touchPrimary,
        borderRadius: tokens.radiusMd,
        backgroundColor: serie.completada ? tokens.setDoneBg : "transparent",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("sesion.opcionesSerie", { n: etiqueta })}
        onPress={() => acciones.onOpcionesSerie(serie, etiqueta)}
        testID={`numero-${serie.id}`}
        style={{ width: ANCHO_SERIE, minHeight: tokens.touchMin, alignItems: "center", justifyContent: "center" }}
      >
        <Texto peso="bold" style={colorTipo ? { color: tokens[colorTipo] } : undefined}>{etiqueta}</Texto>
      </Pressable>
      <Texto tamanio="sm" tono="subtle" centrado numberOfLines={1} style={{ flex: 1 }} testID={`anterior-${serie.id}`}>
        {anterior}
      </Texto>
      {columnas.map((c) => (
        <View key={c} style={{ flex: 1, alignItems: "center", paddingHorizontal: 2 }}>
          <Celda
            valor={borrador[c] ?? valorEnCelda(serie, c, unidad)}
            columna={c}
            etiqueta={t("sesion.celda", { columna: t(`sesion.columnas.${c}`, { unidad: t(`unidades.${unidad}`) }), n: etiqueta })}
            onCambio={(texto) => setBorrador((b) => ({ ...b, [c]: texto }))}
            onSalir={() => void guardar([c])}
            testID={`celda-${serie.id}-${campoDe(c)}`}
          />
        </View>
      ))}
      <View style={{ width: ANCHO_CHECK, alignItems: "center" }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={t(serie.completada ? "sesion.desmarcarSerie" : "sesion.marcarSerie", { n: etiqueta })}
          accessibilityState={{ checked: serie.completada }}
          onPress={() => void marcar()}
          testID={`check-${serie.id}`}
          style={{
            width: tokens.touchCheck,
            height: tokens.touchCheck,
            borderRadius: tokens.radiusMd,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: serie.completada ? tokens.colorSuccess : tokens.colorSurface3,
          }}
        >
          <MaterialCommunityIcons name="check" size={22} color={serie.completada ? tokens.colorBg : tokens.colorTextSubtle} />
        </Pressable>
      </View>
    </View>
  );
}

/** Celda numérica: al enfocarla se selecciona el contenido, así escribir reemplaza (D7). */
function Celda({
  valor,
  columna,
  etiqueta,
  onCambio,
  onSalir,
  testID,
}: {
  valor: string;
  columna: Columna;
  etiqueta: string;
  onCambio: (texto: string) => void;
  onSalir: () => void;
  testID: string;
}) {
  const { tokens, texto } = useApariencia();
  const [foco, setFoco] = useState(false);
  return (
    <TextInput
      value={valor}
      onChangeText={onCambio}
      onFocus={() => setFoco(true)}
      onBlur={() => {
        setFoco(false);
        onSalir();
      }}
      selectTextOnFocus
      keyboardType={columna === "tiempo" ? "numbers-and-punctuation" : columna === "reps" ? "number-pad" : "decimal-pad"}
      returnKeyType="done"
      accessibilityLabel={etiqueta}
      testID={testID}
      style={[
        {
          width: "100%",
          maxWidth: 72,
          minHeight: tokens.touchMin - 4,
          borderRadius: tokens.radiusSm,
          borderWidth: 1,
          borderColor: foco ? tokens.brandAccent : "transparent",
          backgroundColor: foco ? tokens.colorSurface : tokens.colorSurface2,
          color: tokens.colorText,
          fontSize: texto.textLg,
          fontWeight: String(tokens.weightSemibold) as "600",
          textAlign: "center",
          fontVariant: ["tabular-nums"],
        },
        Platform.OS === "web" ? SIN_CONTORNO_WEB : null,
      ]}
    />
  );
}
