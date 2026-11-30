/** Resultado de un cálculo que puede rechazarse sin lanzar excepciones (design.md D3). */
export type Resultado<T, C extends string> = { ok: true; valor: T } | { ok: false; codigo: C };

export const exito = <T>(valor: T): { ok: true; valor: T } => ({ ok: true, valor });

export const fallo = <C extends string>(codigo: C): { ok: false; codigo: C } => ({
  ok: false,
  codigo,
});
