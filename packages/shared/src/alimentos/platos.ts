import { exito, fallo, type Resultado } from "../util/resultado";
import { redondear } from "../util/redondear";
import { calcularRecetaPorPorcion } from "../validacion/receta";
import type { AlimentoImportado } from "./importacion";
import type { PorcionCasera } from "./usda";

/**
 * Comidas típicas argentinas (C-21, design D2): ingredientes y cantidades de una receta publicada
 * (enlace citado, sin copiar su texto), ingredientes de la lista USDA en gramos crudos y peso final
 * cocido. Los valores salen de la misma función de recetas que usa la app (regla dura 6).
 */
export interface Plato {
  clave: string;
  nombre: string;
  sinonimos: string[];
  receta: { url: string; consultada: string };
  ingredientes: { fdcId: string; gramos: number }[];
  /** Peso del plato terminado; sin dato, la suma de los ingredientes (no pierde peso). */
  pesoFinalG?: number | undefined;
  /** Cómo se estimó el peso final (método de cocción y factor de rendimiento). */
  notaPeso?: string | undefined;
  porciones: PorcionCasera[];
}

export interface Macros100g {
  kcal: number;
  proteinas: number;
  carbohidratos: number;
  grasas: number;
}

/** Valores por 100 g del plato terminado: totales de los ingredientes ÷ peso final × 100. */
export function valoresDePlato(plato: Plato, valores: ReadonlyMap<string, Macros100g>): Resultado<Macros100g, string> {
  const ingredientes = [];
  for (const i of plato.ingredientes) {
    const v = valores.get(i.fdcId);
    if (!v) return fallo(`INGREDIENTE_INEXISTENTE:${i.fdcId}`);
    ingredientes.push({
      gramos: i.gramos,
      kcalPor100g: v.kcal,
      proteinasPor100g: v.proteinas,
      carbohidratosPor100g: v.carbohidratos,
      grasasPor100g: v.grasas,
    });
  }
  const total = calcularRecetaPorPorcion(ingredientes, 1);
  const peso = plato.pesoFinalG ?? plato.ingredientes.reduce((s, i) => s + i.gramos, 0);
  const por100 = (x: number, decimales: number) => redondear((x * 100) / peso, decimales);
  return exito({
    kcal: por100(total.kcal, 1),
    proteinas: por100(total.proteinasG, 2),
    carbohidratos: por100(total.carbohidratosG, 2),
    grasas: por100(total.grasasG, 2),
  });
}

/** El plato como alimento global: fuente plataforma y referencia `plato:<clave>`. */
export function alimentoDePlato(plato: Plato, valores: ReadonlyMap<string, Macros100g>): Resultado<AlimentoImportado, string> {
  const r = valoresDePlato(plato, valores);
  if (!r.ok) return r;
  return exito({
    fuente: "plataforma",
    fuenteRef: `plato:${plato.clave}`,
    nombre: plato.nombre,
    categoria: "comidas_preparadas",
    sinonimos: plato.sinonimos,
    ...r.valor,
    fibra: null,
    azucares: null,
    sodioMg: null,
    porciones: plato.porciones,
  });
}
