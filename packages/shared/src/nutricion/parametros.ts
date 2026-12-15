import type { NivelActividad, Objetivo } from "../dominio/enums.ts";

export interface ParametrosNutricionales {
  factorActividad: Record<NivelActividad, number>;
  /** Multiplicador de la meta según el objetivo (SU-10). */
  ajustePorObjetivo: Record<Objetivo, number>;
  /** Gramos de proteína por kilo de peso corporal (SU-11). */
  proteinaGPorKg: Record<Objetivo, number>;
  /** Porción de las kcal que va a grasas (SU-11). */
  porcentajeGrasas: number;
}

/**
 * Valores por defecto aceptados por el usuario el 2026-11-30 (SU-10, SU-11).
 * PENDIENTE: validarlos con un nutricionista (PA-07). Cambiar acá y en el spec
 * `metas-nutricionales`; la lógica de cálculo no se toca.
 */
export const PARAMETROS_NUTRICIONALES_POR_DEFECTO: ParametrosNutricionales = {
  factorActividad: {
    sedentario: 1.2,
    ligero: 1.375,
    moderado: 1.55,
    intenso: 1.725,
    muy_intenso: 1.9,
  },
  ajustePorObjetivo: { bajar_grasa: 0.8, mantener: 1, ganar_musculo: 1.1 },
  proteinaGPorKg: { bajar_grasa: 2.0, mantener: 1.8, ganar_musculo: 1.8 },
  porcentajeGrasas: 0.25,
};
