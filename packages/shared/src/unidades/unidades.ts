import type { UnidadPeso } from "../dominio/enums";
import { redondear } from "../util/redondear";

// Regla dura 7: se guarda siempre en kg y metros. Estas funciones son solo de presentación
// y de conversión de lo que el socio tipea; el valor guardado nunca se redondea (design.md D4).

/** RN-EN-09: equivalencia exacta. */
export const KG_POR_LB = 0.45359237;
export const M_POR_KM = 1000;

export const kgALb = (kg: number): number => kg / KG_POR_LB;
export const lbAKg = (lb: number): number => lb * KG_POR_LB;
export const mAKm = (m: number): number => m / M_POR_KM;
export const kmAM = (km: number): number => km * M_POR_KM;

/** Peso a mostrar en la unidad elegida por el socio, con un decimal. */
export function mostrarPeso(kg: number, unidad: UnidadPeso): number {
  return redondear(unidad === "lb" ? kgALb(kg) : kg, 1);
}

/** Valor tipeado por el socio en su unidad → kilos para guardar (sin redondear). */
export function pesoIngresadoAKg(valor: number, unidad: UnidadPeso): number {
  return unidad === "lb" ? lbAKg(valor) : valor;
}

/** Distancia guardada en metros → kilómetros a mostrar, con un decimal. */
export function mostrarDistancia(m: number): number {
  return redondear(mAKm(m), 1);
}
