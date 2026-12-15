import type { NivelActividad, Objetivo, Sexo } from "../dominio/enums.ts";
import { redondear } from "../util/redondear.ts";
import { exito, fallo, type Resultado } from "../util/resultado.ts";
import { calcularEdad, MAYORIA_DE_EDAD, type FechaISO } from "./edad.ts";
import { metabolismoBasal } from "./metabolismo.ts";
import { PARAMETROS_NUTRICIONALES_POR_DEFECTO, type ParametrosNutricionales } from "./parametros.ts";

export interface PerfilNutricional {
  sexo: Sexo;
  fechaNacimiento: FechaISO;
  pesoKg: number;
  alturaCm: number;
  nivelActividad: NivelActividad;
  objetivo: Objetivo;
  /**
   * RN-NU-08 (decisión del 2026-11-30): solo un profesional de la salud con acceso otorgado
   * por el socio puede habilitar el déficit a un menor. La autorización del tutor NO alcanza.
   */
  deficitHabilitadoPorProfesional?: boolean;
}

export interface MetasNutricionales {
  kcal: number;
  proteinasG: number;
  grasasG: number;
  carbohidratosG: number;
}

export type ErrorMetas = "DEFICIT_NO_HABILITADO_MENOR";

const KCAL_POR_G = { proteinas: 4, carbohidratos: 4, grasas: 9 } as const;

/**
 * Meta diaria y reparto inicial de macros (RN-NU-01, RN-NU-02, RN-NU-08).
 * Redondeos solo en la salida (design.md D4): kcal y gramos enteros.
 */
export function calcularMetas(
  perfil: PerfilNutricional,
  fechaReferencia: FechaISO,
  parametros: ParametrosNutricionales = PARAMETROS_NUTRICIONALES_POR_DEFECTO,
): Resultado<MetasNutricionales, ErrorMetas> {
  const edad = calcularEdad(perfil.fechaNacimiento, fechaReferencia);

  if (
    perfil.objetivo === "bajar_grasa" &&
    edad < MAYORIA_DE_EDAD &&
    perfil.deficitHabilitadoPorProfesional !== true
  ) {
    return fallo("DEFICIT_NO_HABILITADO_MENOR");
  }

  const basal = metabolismoBasal({
    sexo: perfil.sexo,
    pesoKg: perfil.pesoKg,
    alturaCm: perfil.alturaCm,
    edad,
  });
  const kcal = redondear(
    basal *
      parametros.factorActividad[perfil.nivelActividad] *
      parametros.ajustePorObjetivo[perfil.objetivo],
    0,
  );

  const proteinasG = redondear(parametros.proteinaGPorKg[perfil.objetivo] * perfil.pesoKg, 0);
  const grasasG = redondear((kcal * parametros.porcentajeGrasas) / KCAL_POR_G.grasas, 0);
  const restante = kcal - proteinasG * KCAL_POR_G.proteinas - grasasG * KCAL_POR_G.grasas;
  const carbohidratosG = Math.max(0, redondear(restante / KCAL_POR_G.carbohidratos, 0));

  return exito({ kcal, proteinasG, grasasG, carbohidratosG });
}
