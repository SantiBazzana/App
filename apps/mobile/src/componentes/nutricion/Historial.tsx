import { useState } from "react";
import { Platform, View, type LayoutChangeEvent } from "react-native";
import Svg, { Line, Rect, Text as TextoSvg } from "react-native-svg";
import { useApariencia } from "@/tema/apariencia";

/**
 * Barras de calorías por día con la meta de cada día como una marca horizontal (C-53, mockup 12 y 13).
 * Un día sin registro es una barra mínima; un día con meta distinta (entreno o descanso) tiene su propia marca.
 */

const ALTO = 150;
const ABAJO = 20;
const ARRIBA = 6;

export interface BarraHistorial {
  kcal: number;
  metaKcal: number | null;
  conRegistro: boolean;
  esHoy: boolean;
}

export function GraficoHistorial({
  barras,
  etiquetas,
  descripcion,
  testID,
}: {
  barras: readonly BarraHistorial[];
  etiquetas: readonly string[];
  descripcion: string;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  const [ancho, setAncho] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setAncho(Math.round(e.nativeEvent.layout.width));

  const maximo = Math.max(1, ...barras.map((b) => Math.max(b.kcal, b.metaKcal ?? 0))) * 1.1;
  const util = ALTO - ABAJO - ARRIBA;
  const columnas = Math.max(barras.length, 1);
  const paso = ancho / columnas;
  const anchoBarra = Math.max(3, Math.min(28, paso * 0.6));
  const y = (v: number) => ARRIBA + util - (v / maximo) * util;
  // En la web el texto del SVG no hereda la fuente de la app (igual que en los gráficos de Progreso).
  const fuente = Platform.OS === "web" ? { fontFamily: tokens.fontSans } : {};

  return (
    <View onLayout={onLayout} accessible accessibilityRole="image" accessibilityLabel={descripcion} testID={testID} style={{ height: ALTO }}>
      {ancho > 0 ? (
        <Svg width={ancho} height={ALTO}>
          {barras.map((b, i) => {
            const centro = paso * i + paso / 2;
            const alto = b.conRegistro ? Math.max(2, (b.kcal / maximo) * util) : 2;
            const color = !b.conRegistro ? tokens.colorSurface3 : b.esHoy ? tokens.brandAccent : tokens.brandAccentSoft;
            return (
              <Rect key={`b${i}`} x={centro - anchoBarra / 2} y={ARRIBA + util - alto} width={anchoBarra} height={alto} rx={Math.min(4, anchoBarra / 2)} fill={color} />
            );
          })}
          {barras.map((b, i) => {
            if (b.metaKcal === null) return null;
            const centro = paso * i + paso / 2;
            const extra = Math.min(4, paso * 0.15);
            return (
              <Line
                key={`m${i}`}
                x1={centro - anchoBarra / 2 - extra}
                x2={centro + anchoBarra / 2 + extra}
                y1={y(b.metaKcal)}
                y2={y(b.metaKcal)}
                stroke={tokens.colorText}
                strokeWidth={2}
                strokeLinecap="round"
              />
            );
          })}
          {etiquetas.map((texto, i) =>
            texto ? (
              <TextoSvg
                key={`e${i}`}
                x={paso * i + paso / 2}
                y={ALTO - 5}
                fontSize={11}
                {...fuente}
                fill={tokens.colorTextMuted}
                textAnchor="middle"
                fontWeight={barras[i]?.esHoy ? "700" : "400"}
              >
                {texto}
              </TextoSvg>
            ) : null,
          )}
        </Svg>
      ) : null}
    </View>
  );
}
