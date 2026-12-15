import type { Sexo } from "../dominio/enums.ts";

/**
 * Constante de Mifflin-St Jeor por sexo (RN-NU-01).
 * PA-08 (resuelta 2026-11-30): "otro" usa el promedio de ambas, (5 + −161) / 2 = −78.
 */
export const CONSTANTE_MIFFLIN: Record<Sexo, number> = {
  masculino: 5,
  femenino: -161,
  otro: -78,
};

export interface DatosBasal {
  sexo: Sexo;
  pesoKg: number;
  alturaCm: number;
  edad: number;
}

/** Metabolismo basal en kcal (sin redondear): 10·kg + 6,25·cm − 5·edad + constante. */
export function metabolismoBasal({ sexo, pesoKg, alturaCm, edad }: DatosBasal): number {
  return 10 * pesoKg + 6.25 * alturaCm - 5 * edad + CONSTANTE_MIFFLIN[sexo];
}
