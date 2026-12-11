/**
 * Gráficos de la ficha del socio (C-40, mockups 2 y 3): SVG de servidor, solo con clases que usan
 * tokens (panel.css). Sin dependencias: el panel no carga una librería de gráficos para dos formas.
 */

function escala(max: number, pasos: number): number[] {
  const tope = max <= 0 ? pasos : max;
  const paso = Math.max(1, Math.ceil(tope / pasos / niceBase(tope / pasos)) * niceBase(tope / pasos));
  return Array.from({ length: pasos + 1 }, (_, i) => i * paso);
}

function niceBase(v: number): number {
  if (v <= 1) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return v / p > 5 ? p * 5 : v / p > 2 ? p * 2 : p;
}

export function Barras(props: {
  valores: number[];
  etiquetas: string[];
  aria: string;
  formatoEje: (v: number) => string;
  formatoValor: (v: number) => string;
}) {
  const L = 40;
  const R = 416;
  const T = 14;
  const B = 140;
  const marcas = escala(Math.max(...props.valores, 0), 4);
  const max = marcas.at(-1) ?? 1;
  const ancho = (R - L) / Math.max(props.valores.length, 1);
  const y = (v: number) => B - (v / max) * (B - T);
  const ultimo = props.valores.length - 1;
  return (
    <svg className="seg-chart" viewBox="0 0 420 170" role="img" aria-label={props.aria}>
      {marcas.map((v) => (
        <g key={v}>
          <line className="grid-l" x1={L} x2={R} y1={y(v)} y2={y(v)} />
          <text className="axis" x={L - 6} y={y(v) + 3} textAnchor="end">
            {props.formatoEje(v)}
          </text>
        </g>
      ))}
      {props.valores.map((v, i) => {
        const h = Math.max(B - y(v), 2);
        const x = L + i * ancho + 4;
        return (
          <g key={props.etiquetas[i] ?? i}>
            <rect className={i === ultimo ? "bar on" : "bar"} x={x} y={B - h} width={ancho - 8} height={h} rx={3} />
            {i % 2 === 1 ? (
              <text className="axis" x={x + (ancho - 8) / 2} y={B + 16} textAnchor="middle">
                {props.etiquetas[i]}
              </text>
            ) : null}
          </g>
        );
      })}
      {ultimo >= 0 ? (
        <text className="tip" x={L + ultimo * ancho + ancho / 2} y={y(props.valores[ultimo] ?? 0) - 6} textAnchor="middle">
          {props.formatoValor(props.valores[ultimo] ?? 0)}
        </text>
      ) : null}
    </svg>
  );
}

export function Linea(props: { puntos: { etiqueta: string; valor: number }[]; aria: string; formato: (v: number) => string }) {
  const L = 52;
  const R = 512;
  const T = 22;
  const B = 164;
  const valores = props.puntos.map((p) => p.valor);
  const minimo = Math.min(...valores);
  const maximo = Math.max(...valores);
  const margen = Math.max((maximo - minimo) * 0.15, 2.5);
  const bajo = Math.max(0, minimo - margen);
  const alto = maximo + margen;
  const y = (v: number) => B - ((v - bajo) / (alto - bajo)) * (B - T);
  const x = (i: number) => (props.puntos.length === 1 ? (L + R) / 2 : L + (i * (R - L)) / (props.puntos.length - 1));
  const d = props.puntos.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.valor)}`).join("");
  const area = props.puntos.length > 1 ? `${d}L${x(props.puntos.length - 1)} ${B}L${x(0)} ${B}Z` : "";
  const marcas = [0, 1, 2, 3].map((i) => bajo + ((alto - bajo) * i) / 3);
  const mejor = valores.indexOf(maximo);
  const cadaCuanto = Math.max(1, Math.ceil(props.puntos.length / 6));
  return (
    <svg className="seg-chart" viewBox="0 0 520 200" role="img" aria-label={props.aria}>
      {marcas.map((v) => (
        <g key={v}>
          <line className="grid-l" x1={L} x2={R} y1={y(v)} y2={y(v)} />
          <text className="axis" x={L - 6} y={y(v) + 3} textAnchor="end">
            {props.formato(v)}
          </text>
        </g>
      ))}
      {area ? <path className="area" d={area} /> : null}
      <path className="line" d={d} />
      {props.puntos.map((p, i) => (
        <g key={`${p.etiqueta}-${i}`}>
          <circle className={i === mejor ? "dot rec" : "dot"} cx={x(i)} cy={y(p.valor)} r={i === mejor ? 5 : 3.5} />
          {i % cadaCuanto === 0 || i === props.puntos.length - 1 ? (
            <text className="axis" x={x(i)} y={B + 18} textAnchor="middle">
              {p.etiqueta}
            </text>
          ) : null}
        </g>
      ))}
      <text className="tip" x={x(mejor)} y={y(maximo) - 12} textAnchor="middle">
        {props.formato(maximo)}
      </text>
    </svg>
  );
}
