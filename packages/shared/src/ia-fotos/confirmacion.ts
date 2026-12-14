// C-29 (D4, D9): el borrador que el socio revisa antes de guardar (RN-IA-05, RN-IA-06). Los ítems con
// alimento de la base los vuelve a calcular la base al guardar; los estimados viajan con estos valores.

import type { ClaveOculto, PreguntaOculto, ResultadoAnalisisIa, ValoresNutricionales } from "./analisis";
import type { ValoresPor100g } from "../nutricion/diario";
import { redondear } from "../util/redondear";

export const GRAMOS_MAXIMOS_ITEM = 5000;

export interface ItemBorrador extends ValoresNutricionales {
  clave: string;
  nombre: string;
  gramos: number;
  alimentoId: string | null;
  /** `null` si lo sumó el socio: se guarda como manual. */
  confianza: number | null;
  /** Sin alimento de la base: los valores son los que estimó la IA. */
  estimado: boolean;
  /** Valores y gramos de partida: siempre se escala desde acá para no acumular redondeos. */
  origen: ValoresNutricionales & { gramos: number };
}

export function itemsDelResultado(resultado: ResultadoAnalisisIa): ItemBorrador[] {
  return resultado.alimentos.map((a, i) => {
    const valores = { kcal: a.kcal, proteinas: a.proteinas, carbohidratos: a.carbohidratos, grasas: a.grasas };
    return {
      clave: `ia-${i}`,
      nombre: a.nombre,
      gramos: a.gramos,
      alimentoId: a.alimento_id,
      confianza: a.confianza,
      estimado: a.fuente === "modelo",
      ...valores,
      origen: { ...valores, gramos: a.gramos },
    };
  });
}

function escalar(valores: ValoresNutricionales, factor: number): ValoresNutricionales {
  return {
    kcal: redondear(valores.kcal * factor, 1),
    proteinas: redondear(valores.proteinas * factor, 1),
    carbohidratos: redondear(valores.carbohidratos * factor, 1),
    grasas: redondear(valores.grasas * factor, 1),
  };
}

export function conGramos(item: ItemBorrador, gramos: number): ItemBorrador {
  if (!(gramos > 0 && gramos <= GRAMOS_MAXIMOS_ITEM)) throw new Error(`Gramos fuera de rango: ${gramos}`);
  return { ...item, gramos, ...escalar(item.origen, gramos / item.origen.gramos) };
}

/** Un alimento de la base que el socio suma al plato ("Agregar alimento" o "Sí" a una pregunta). */
export function itemDeAlimento(
  clave: string,
  alimento: ValoresPor100g & { id: string; nombre: string },
  gramos: number,
): ItemBorrador {
  const por100g = {
    kcal: alimento.kcal100g,
    proteinas: alimento.proteinas100g,
    carbohidratos: alimento.carbohidratos100g,
    grasas: alimento.grasas100g,
  };
  const base: ItemBorrador = {
    clave,
    nombre: alimento.nombre,
    gramos: 100,
    alimentoId: alimento.id,
    confianza: null,
    estimado: false,
    ...por100g,
    origen: { ...por100g, gramos: 100 },
  };
  return conGramos(base, gramos);
}

export function totalesDelPlato(items: readonly ItemBorrador[]): ValoresNutricionales {
  const suma = (campo: keyof ValoresNutricionales) => redondear(items.reduce((t, i) => t + i[campo], 0), 1);
  return { kcal: suma("kcal"), proteinas: suma("proteinas"), carbohidratos: suma("carbohidratos"), grasas: suma("grasas") };
}

export type ItemParaConfirmar =
  | { alimentoId: string; gramos: number; confianza?: number }
  | (ValoresNutricionales & { nombre: string; gramos: number; confianza: number });

/** El `p_items` de `confirmar_comida_ia`. */
export function itemsParaConfirmar(items: readonly ItemBorrador[]): ItemParaConfirmar[] {
  return items.map((i) => {
    const confianza = i.confianza === null ? null : redondear(i.confianza, 2);
    if (i.alimentoId !== null) {
      return { alimentoId: i.alimentoId, gramos: i.gramos, ...(confianza === null ? {} : { confianza }) };
    }
    return {
      nombre: i.nombre,
      gramos: i.gramos,
      kcal: i.kcal,
      proteinas: i.proteinas,
      carbohidratos: i.carbohidratos,
      grasas: i.grasas,
      confianza: confianza ?? 0,
    };
  });
}

export type RespuestasOcultos = Partial<Record<ClaveOculto, boolean>>;

export function preguntasPendientes(preguntas: readonly PreguntaOculto[], respuestas: RespuestasOcultos): number {
  return preguntas.filter((p) => respuestas[p.clave] === undefined).length;
}
