/**
 * Redondea a `decimales` cifras evitando errores de punto flotante (1.005 → 1.01).
 * Simétrico para negativos (−1.25 → −1.3). Usar SOLO en la salida de un cálculo (design.md D4).
 */
export function redondear(valor: number, decimales: number): number {
  if (!Number.isFinite(valor)) return valor;
  const signo = valor < 0 ? -1 : 1;
  const absoluto = Math.abs(valor);
  const escalado = Math.round(Number(`${absoluto}e${decimales}`));
  return signo * Number(`${escalado}e-${decimales}`);
}
