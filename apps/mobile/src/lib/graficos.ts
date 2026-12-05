/** Escala de los gráficos del progreso (C-18, D6-A): marcas redondas de 1, 2 o 5 × 10ⁿ. */

function pasoRedondo(crudo: number): number {
  const potencia = 10 ** Math.floor(Math.log10(crudo));
  const fraccion = crudo / potencia;
  const base = fraccion <= 1 ? 1 : fraccion <= 2 ? 2 : fraccion <= 5 ? 5 : 10;
  return base * potencia;
}

/** Marcas del eje que cubren [min, max] con unos 3 a 5 intervalos. */
export function marcasDelEje(min: number, max: number, intervalos = 3): number[] {
  if (max <= 0 && min >= 0) return [0, 1];
  let desde = min;
  let hasta = max;
  if (hasta === desde) {
    desde -= Math.max(1, Math.abs(desde) * 0.05);
    hasta += Math.max(1, Math.abs(hasta) * 0.05);
  }
  const paso = pasoRedondo((hasta - desde) / intervalos);
  const inicio = Math.floor(desde / paso) * paso;
  const marcas: number[] = [];
  for (let v = inicio; v < hasta + paso; v += paso) marcas.push(Math.round(v * 1e6) / 1e6);
  return marcas;
}
