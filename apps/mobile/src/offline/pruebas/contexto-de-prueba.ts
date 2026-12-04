import type { Contexto } from "../contexto";
import { baseDePrueba, type BaseDePrueba } from "./base-de-prueba";

export const USUARIO = "a0000000-0000-4000-8000-000000000001";
export const OTRO_USUARIO = "a0000000-0000-4000-8000-000000000002";
export const CADENA = "b0000000-0000-4000-8000-000000000001";
export const DISPOSITIVO = "d0000000-0000-4000-8000-000000000001";
export const BANCA = "f1000000-0000-4000-8000-000000000001";
export const SENTADILLA = "f1000000-0000-4000-8000-000000000002";
export const PLANCHA = "f1000000-0000-4000-8000-000000000007";

export interface ContextoDePrueba extends Contexto {
  /** Adelanta el reloj de la prueba. */
  avanzar(ms: number): void;
}

/** UUID válidos y predecibles (los esquemas de shared exigen GUID). */
export function generadorDeIds(prefijo = "c0000000") {
  let n = 0;
  return () => `${prefijo}-0000-4000-8000-${String(++n).padStart(12, "0")}`;
}

export function contextoDePrueba(
  prueba: BaseDePrueba,
  { usuarioId = USUARIO, inicio = "2026-12-03T18:00:00.000Z", prefijo = "c0000000" } = {},
): ContextoDePrueba {
  let reloj = Date.parse(inicio);
  return {
    base: prueba.base,
    usuarioId,
    gimnasioId: CADENA,
    dispositivoId: DISPOSITIVO,
    ahora: () => new Date(reloj),
    nuevoId: generadorDeIds(prefijo),
    avanzar: (ms) => {
      reloj += ms;
    },
  };
}

export async function contextoNuevo(opciones?: Parameters<typeof contextoDePrueba>[1]) {
  const prueba = await baseDePrueba();
  return { prueba, ctx: contextoDePrueba(prueba, opciones) };
}
