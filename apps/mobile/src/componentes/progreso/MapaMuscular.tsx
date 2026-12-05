import { etiquetas, nivelMuscular, type Musculo, type NivelMuscular } from "@app/shared";
import { View } from "react-native";
import Svg, { Ellipse, Path, Rect } from "react-native-svg";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import type { SeriesDeMusculo } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

/**
 * Mapa muscular semanal (C-18, D7-A). La figura es un dibujo estilizado provisorio (TBD): para
 * cambiarla se reemplazan FRENTE y ESPALDA sin tocar la lógica. Cada región se pinta con el acento
 * de la cadena en cinco escalones de opacidad (nivelMuscular de packages/shared).
 */

/** Opacidad del acento por escalón (0 = sin color). */
const OPACIDAD: Record<NivelMuscular, number> = { 0: 0, 1: 0.3, 2: 0.55, 3: 0.8, 4: 1 };

type Forma =
  | { m: Musculo | null; tipo: "elipse"; cx: number; cy: number; rx: number; ry: number }
  | { m: Musculo | null; tipo: "rect"; x: number; y: number; w: number; h: number; r: number }
  | { m: Musculo | null; tipo: "path"; d: string };

const e = (m: Musculo | null, cx: number, cy: number, rx: number, ry: number): Forma => ({
  m,
  tipo: "elipse",
  cx,
  cy,
  rx,
  ry,
});
const r = (
  m: Musculo | null,
  x: number,
  y: number,
  w: number,
  h: number,
  radio: number,
): Forma => ({ m, tipo: "rect", x, y, w, h, r: radio });
const p = (m: Musculo | null, d: string): Forma => ({ m, tipo: "path", d });
const par = (f: (x: number) => Forma, izq: number, der: number) => [f(izq), f(der)];

const MANOS_Y_PIES = [
  ...par((x) => e(null, x, 124, 5, 6), 25, 95),
  ...par((x) => e(null, x, 180, 6, 5), 47, 73),
  ...par((x) => e(null, x, 234, 6, 4), 46, 74),
];

export const FRENTE: readonly Forma[] = [
  e(null, 60, 18, 11, 14),
  p("trapecios", "M50 34 L60 31 L70 34 L74 42 L46 42 Z"),
  ...par((x) => e("hombros", x, 50, 10, 9), 39, 81),
  ...par((x) => r("pecho", x, 44, 14.5, 20, 6), 45, 60.5),
  ...par((x) => e("biceps", x, 74, 7, 13), 33, 87),
  ...par((x) => e("antebrazos", x, 103, 6, 15), 28, 92),
  r("abdominales", 48, 66, 24, 40, 7),
  ...par((x) => e("abductores", x, 114, 6, 10), 43, 77),
  ...par((x) => e("cuadriceps", x, 148, 9, 26), 47, 73),
  ...par((x) => e("aductores", x, 134, 3.5, 14), 57.5, 62.5),
  ...par((x) => e("gemelos", x, 207, 6.5, 21), 47, 73),
  ...MANOS_Y_PIES,
];

export const ESPALDA: readonly Forma[] = [
  e(null, 60, 18, 11, 14),
  r("cuello", 55, 30, 10, 6, 2),
  p("trapecios", "M46 42 L60 34 L74 42 L66 56 L54 56 Z"),
  ...par((x) => e("hombros", x, 50, 10, 9), 39, 81),
  r("espalda_superior", 47, 56, 26, 12, 4),
  p("dorsales", "M46 58 L56 70 L56 90 L48 86 Z"),
  p("dorsales", "M74 58 L64 70 L64 90 L72 86 Z"),
  ...par((x) => e("triceps", x, 74, 7, 13), 33, 87),
  ...par((x) => e("antebrazos", x, 103, 6, 15), 28, 92),
  r("espalda_baja", 52, 92, 16, 14, 5),
  ...par((x) => e("gluteos", x, 118, 10, 11), 51, 69),
  ...par((x) => e("isquiotibiales", x, 153, 9, 22), 49, 71),
  ...par((x) => e("gemelos", x, 205, 8, 20), 47, 73),
  ...MANOS_Y_PIES,
];

function Figura({
  formas,
  series,
  titulo,
}: {
  formas: readonly Forma[];
  series: ReadonlyMap<Musculo, number>;
  titulo: string;
}) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
      <View
        style={{ width: "100%" }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg width="100%" height={200} viewBox="10 0 100 244">
          {formas.flatMap((f, i) => {
            const nivel = f.m ? nivelMuscular(series.get(f.m) ?? 0) : 0;
            const capas = [
              { relleno: f.m ? tokens.colorSurface3 : tokens.colorSurface2, opacidad: 1 },
              ...(nivel > 0 ? [{ relleno: tokens.brandAccent, opacidad: OPACIDAD[nivel] }] : []),
            ];
            return capas.map((c, j) => {
              const key = `${i}-${j}`;
              const comun = {
                fill: c.relleno,
                fillOpacity: c.opacidad,
                stroke: f.m ? tokens.colorBg : tokens.colorBorderStrong,
                strokeWidth: f.m ? 1 : 0.8,
              };
              if (f.tipo === "elipse")
                return <Ellipse key={key} {...comun} cx={f.cx} cy={f.cy} rx={f.rx} ry={f.ry} />;
              if (f.tipo === "rect")
                return (
                  <Rect key={key} {...comun} x={f.x} y={f.y} width={f.w} height={f.h} rx={f.r} />
                );
              return <Path key={key} {...comun} d={f.d} />;
            });
          })}
        </Svg>
      </View>
      <Texto tamanio="xs" tono="subtle">
        {titulo}
      </Texto>
    </View>
  );
}

const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const textoSeries = (n: number) =>
  t(n === 1 ? "progreso.serie" : "progreso.series", { n: decimal.format(n) });

function Muestra({ nivel }: { nivel: NivelMuscular }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        width: 22,
        height: 10,
        borderRadius: 3,
        backgroundColor: tokens.colorSurface3,
        overflow: "hidden",
      }}
    >
      {nivel > 0 ? (
        <View style={{ flex: 1, backgroundColor: tokens.brandAccent, opacity: OPACIDAD[nivel] }} />
      ) : null}
    </View>
  );
}

export function MapaMuscular({ musculos }: { musculos: readonly SeriesDeMusculo[] }) {
  const { tokens } = useApariencia();
  const series = new Map(musculos.map((m) => [m.musculo, m.series]));
  const detalle = musculos.length
    ? musculos.map((m) => `${etiquetas.musculo[m.musculo]} ${textoSeries(m.series)}`).join(", ")
    : t("progreso.semanaSinSeries");
  return (
    <View style={{ gap: tokens.space3 }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={t("progreso.mapaAccesible", { detalle })}
        style={{ flexDirection: "row", gap: tokens.space2 }}
        testID="mapa-muscular"
      >
        <Figura formas={FRENTE} series={series} titulo={t("progreso.frente")} />
        <Figura formas={ESPALDA} series={series} titulo={t("progreso.espalda")} />
      </View>
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1, flexWrap: "wrap" }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Texto tamanio="xs" tono="muted">
          {t("progreso.escala")}
        </Texto>
        {([0, 1, 2, 3, 4] as const).map((n, i) => (
          <View key={n} style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
            <Muestra nivel={n} />
            <Texto tamanio="xs" tono="muted">
              {["0", "1–3", "3–6", "6–10", "+10"][i]}
            </Texto>
          </View>
        ))}
      </View>
      {musculos.length === 0 ? (
        <Texto tamanio="sm" tono="muted">
          {t("progreso.semanaSinSeries")}
        </Texto>
      ) : (
        <View>
          {musculos.map((m) => (
            <View
              key={m.musculo}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: tokens.space2,
                minHeight: 30,
              }}
              testID={`musculo-${m.musculo}`}
            >
              <Muestra nivel={nivelMuscular(m.series)} />
              <Texto tamanio="sm" style={{ flex: 1 }}>
                {etiquetas.musculo[m.musculo]}
              </Texto>
              <Texto tamanio="sm" tono="muted">
                {textoSeries(m.series)}
              </Texto>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
