import { useState } from "react";
import { Platform, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as TextoSvg } from "react-native-svg";
import { marcasDelEje } from "@/lib/graficos";
import { useApariencia } from "@/tema/apariencia";

/**
 * Gráficos propios con react-native-svg (C-18, D6-A): barras semanales y línea de evolución.
 * Colores y tamaños de los tokens; la descripción accesible la arma la pantalla con los valores.
 */

const ALTO = 170;
const IZQUIERDA = 36;
const DERECHA = 6;
const ARRIBA = 18;
const ABAJO = 22;

function useAncho() {
  const [ancho, setAncho] = useState(0);
  return {
    ancho,
    onLayout: (e: LayoutChangeEvent) => setAncho(Math.round(e.nativeEvent.layout.width)),
  };
}

export interface GraficoProps {
  valores: readonly number[];
  /** Etiqueta del eje X por valor; vacía para no mostrarla. */
  etiquetas: readonly string[];
  /** Texto corto de una marca del eje Y. */
  formatoEje: (v: number) => string;
  /** Texto del valor resaltado (el último). */
  formatoValor: (v: number) => string;
  descripcion: string;
  testID?: string;
}

export function GraficoBarras({
  valores,
  etiquetas,
  formatoEje,
  formatoValor,
  descripcion,
  testID,
}: GraficoProps) {
  const { tokens, texto } = useApariencia();
  // En web el texto SVG no hereda la fuente del sistema: se le pasa el token.
  const fuente = Platform.OS === "web" ? { fontFamily: tokens.fontSans } : {};
  const { ancho, onLayout } = useAncho();
  const marcas = marcasDelEje(0, Math.max(0, ...valores));
  const tope = marcas.at(-1) ?? 1;
  const abajo = ALTO - ABAJO;
  const y = (v: number) => abajo - (v / tope) * (abajo - ARRIBA);
  const paso = valores.length ? (ancho - IZQUIERDA - DERECHA) / valores.length : 0;
  const hueco = Math.min(6, paso * 0.25);
  const ultimo = valores.length - 1;
  return (
    <View
      onLayout={onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel={descripcion}
      testID={testID}
      style={{ height: ALTO }}
    >
      {ancho > 0 ? (
        <Svg width={ancho} height={ALTO}>
          {marcas.map((m) => (
            <Line
              key={`l${m}`}
              x1={IZQUIERDA}
              x2={ancho - DERECHA}
              y1={y(m)}
              y2={y(m)}
              stroke={tokens.colorBorder}
              strokeWidth={1}
            />
          ))}
          {marcas.map((m) => (
            <TextoSvg
              {...fuente}
              key={`t${m}`}
              x={IZQUIERDA - 4}
              y={y(m) + 3}
              fontSize={texto.textXs - 2}
              fill={tokens.colorTextSubtle}
              textAnchor="end"
            >
              {formatoEje(m)}
            </TextoSvg>
          ))}
          {valores.map((v, i) => {
            const x = IZQUIERDA + i * paso + hueco / 2;
            const alto = Math.max(2, abajo - y(v));
            return (
              <Rect
                key={`b${i}`}
                x={x}
                y={abajo - alto}
                width={Math.max(1, paso - hueco)}
                height={alto}
                rx={3}
                fill={i === ultimo ? tokens.brandAccent : tokens.colorSurface3}
              />
            );
          })}
          {etiquetas.map((e, i) =>
            e ? (
              <TextoSvg
                {...fuente}
                key={`x${i}`}
                x={IZQUIERDA + i * paso + paso / 2}
                y={ALTO - 6}
                fontSize={texto.textXs - 2}
                fill={tokens.colorTextSubtle}
                textAnchor="middle"
              >
                {e}
              </TextoSvg>
            ) : null,
          )}
          {ultimo >= 0 && valores[ultimo]! > 0 ? (
            <TextoSvg
              {...fuente}
              x={IZQUIERDA + ultimo * paso + paso / 2}
              y={y(valores[ultimo]!) - 5}
              fontSize={texto.textXs - 1}
              fontWeight="700"
              fill={tokens.colorText}
              textAnchor="end"
            >
              {formatoValor(valores[ultimo]!)}
            </TextoSvg>
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}

export function GraficoLinea({
  valores,
  etiquetas,
  formatoEje,
  formatoValor,
  descripcion,
  resaltados = [],
  testID,
}: GraficoProps & { resaltados?: readonly boolean[] }) {
  const { tokens, texto } = useApariencia();
  // En web el texto SVG no hereda la fuente del sistema: se le pasa el token.
  const fuente = Platform.OS === "web" ? { fontFamily: tokens.fontSans } : {};
  const { ancho, onLayout } = useAncho();
  const marcas = marcasDelEje(Math.min(...valores), Math.max(...valores));
  const piso = marcas[0] ?? 0;
  const tope = marcas.at(-1) ?? 1;
  const abajo = ALTO - ABAJO;
  const y = (v: number) => abajo - ((v - piso) / (tope - piso || 1)) * (abajo - ARRIBA);
  const usable = ancho - IZQUIERDA - DERECHA - 16;
  const x = (i: number) =>
    IZQUIERDA + 8 + (valores.length > 1 ? (i * usable) / (valores.length - 1) : usable / 2);
  const camino = valores.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join(" ");
  const ultimo = valores.length - 1;
  return (
    <View
      onLayout={onLayout}
      accessible
      accessibilityRole="image"
      accessibilityLabel={descripcion}
      testID={testID}
      style={{ height: ALTO }}
    >
      {ancho > 0 && valores.length > 0 ? (
        <Svg width={ancho} height={ALTO}>
          {marcas.map((m) => (
            <Line
              key={`l${m}`}
              x1={IZQUIERDA}
              x2={ancho - DERECHA}
              y1={y(m)}
              y2={y(m)}
              stroke={tokens.colorBorder}
              strokeWidth={1}
            />
          ))}
          {marcas.map((m) => (
            <TextoSvg
              {...fuente}
              key={`t${m}`}
              x={IZQUIERDA - 4}
              y={y(m) + 3}
              fontSize={texto.textXs - 2}
              fill={tokens.colorTextSubtle}
              textAnchor="end"
            >
              {formatoEje(m)}
            </TextoSvg>
          ))}
          {valores.length > 1 ? (
            <>
              <Path
                d={`${camino} L${x(ultimo)} ${abajo} L${x(0)} ${abajo} Z`}
                fill={tokens.brandAccentSoft}
              />
              <Path
                d={camino}
                fill="none"
                stroke={tokens.brandAccent}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </>
          ) : null}
          {valores.map((v, i) => (
            <Circle
              key={`p${i}`}
              cx={x(i)}
              cy={y(v)}
              r={3.5}
              fill={resaltados[i] ? tokens.brandAccent : tokens.colorSurface}
              stroke={tokens.brandAccent}
              strokeWidth={2}
            />
          ))}
          {etiquetas.map((e, i) =>
            e ? (
              <TextoSvg
                {...fuente}
                key={`x${i}`}
                x={x(i)}
                y={ALTO - 6}
                fontSize={texto.textXs - 2}
                fill={tokens.colorTextSubtle}
                textAnchor="middle"
              >
                {e}
              </TextoSvg>
            ) : null,
          )}
          <TextoSvg
            {...fuente}
            x={x(ultimo)}
            y={y(valores[ultimo]!) - 9}
            fontSize={texto.textXs - 1}
            fontWeight="700"
            fill={tokens.colorText}
            textAnchor="end"
          >
            {formatoValor(valores[ultimo]!)}
          </TextoSvg>
        </Svg>
      ) : null}
    </View>
  );
}

/** Etiquetas del eje X espaciadas: la primera, cada `cada` y la última. */
export function etiquetasEspaciadas(todas: readonly string[], cada: number): string[] {
  return todas.map((e, i) => (i === 0 || i === todas.length - 1 || i % cada === 0 ? e : ""));
}
