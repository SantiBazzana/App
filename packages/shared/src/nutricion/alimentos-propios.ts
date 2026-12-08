import { redondear } from "../util/redondear";
import { productoExacto, type ValoresItem, type ValoresPor100g } from "./diario";

/**
 * Alimentos y recetas propios (C-24, design D1, D2 y D4).
 * - El socio carga un alimento por porción de referencia; la app lo pasa a 100 g, que es lo que
 *   guarda la base (la base no repite la conversión).
 * - La vista previa de la receta y de un ítem de receta repiten los cálculos de los triggers de
 *   C-20 (`privado.calcular_totales_receta` y el snapshot del ítem); el valor guardado es siempre
 *   el de la base.
 */

export interface ValoresDePorcion extends ValoresItem {
  gramos: number;
  fibraG?: number | null;
  azucaresG?: number | null;
  sodioMg?: number | null;
}

export interface ValoresPor100gCompletos extends ValoresPor100g {
  fibra100g: number | null;
  azucares100g: number | null;
  sodioMg100g: number | null;
}

const a100g = (valor: number | null | undefined, gramos: number, decimales: number): number | null =>
  valor === null || valor === undefined ? null : redondear((valor * 100) / gramos, decimales);

/** Valores de la porción de referencia → valores cada 100 g, con los decimales de cada columna. */
export function valoresPor100g(porcion: ValoresDePorcion): ValoresPor100gCompletos {
  const g = porcion.gramos;
  return {
    kcal100g: redondear((porcion.kcal * 100) / g, 1),
    proteinas100g: redondear((porcion.proteinasG * 100) / g, 2),
    carbohidratos100g: redondear((porcion.carbohidratosG * 100) / g, 2),
    grasas100g: redondear((porcion.grasasG * 100) / g, 2),
    fibra100g: a100g(porcion.fibraG, g, 2),
    azucares100g: a100g(porcion.azucaresG, g, 2),
    sodioMg100g: a100g(porcion.sodioMg, g, 1),
  };
}

/** Valores guardados cada 100 g → valores de la porción de referencia, para editar (un decimal). */
export function valoresDePorcion(valores: ValoresPor100g, gramos: number): ValoresItem {
  const v = (por100g: number) => redondear((por100g * gramos) / 100, 1);
  return {
    kcal: v(valores.kcal100g),
    proteinasG: v(valores.proteinas100g),
    carbohidratosG: v(valores.carbohidratos100g),
    grasasG: v(valores.grasas100g),
  };
}

export type CampoDePorcion = "kcal" | "proteinasG" | "carbohidratosG" | "grasasG" | "fibraG" | "azucaresG" | "sodioMg";

/** Máximos cada 100 g que acepta la base (checks de `alimento`, C-20). */
export const LIMITES_POR_100G: Record<CampoDePorcion, number> = {
  kcal: 900,
  proteinasG: 100,
  carbohidratosG: 100,
  grasasG: 100,
  fibraG: 100,
  azucaresG: 100,
  sodioMg: 100000,
};

/** Campos que, pasados a 100 g, superan lo que acepta la base. */
export function camposFueraDeLimite(valores: ValoresPor100gCompletos): CampoDePorcion[] {
  const por100g: Record<CampoDePorcion, number | null> = {
    kcal: valores.kcal100g,
    proteinasG: valores.proteinas100g,
    carbohidratosG: valores.carbohidratos100g,
    grasasG: valores.grasas100g,
    fibraG: valores.fibra100g,
    azucaresG: valores.azucares100g,
    sodioMg: valores.sodioMg100g,
  };
  return (Object.keys(LIMITES_POR_100G) as CampoDePorcion[]).filter((c) => {
    const v = por100g[c];
    return v !== null && v > LIMITES_POR_100G[c];
  });
}

export interface IngredienteDeReceta extends ValoresPor100g {
  gramos: number;
}

export interface TotalesDeReceta extends ValoresItem {
  gramosPorcion: number;
}

/** n / d redondeado a entero, mitades hacia arriba (n y d enteros, n ≥ 0, d > 0), como round() de Postgres. */
const dividirRedondeado = (n: number, d: number): number => Math.floor((2 * n + d) / (2 * d));

/**
 * Totales por porción como `privado.calcular_totales_receta`: suma de valor cada 100 g × gramos / 100,
 * dividida por las porciones y redondeada a 0,1. Con enteros, para que coincida exacto con numeric.
 */
export function totalesDeReceta(ingredientes: readonly IngredienteDeReceta[], porciones: number): TotalesDeReceta {
  const decimos = (g: number) => Math.round(g * 10);
  const porPorcion = (campo: keyof ValoresPor100g, decimales: number): number => {
    let total = 0; // en unidades de 10^-(decimales + 1) × gramos
    for (const i of ingredientes) total += Math.round(i[campo] * 10 ** decimales) * decimos(i.gramos);
    // total / 10^(decimales+1) / 100 / porciones, a 0,1 → en décimos: total × 10 / (10^(decimales+3) × porciones)
    return dividirRedondeado(total * 10, 10 ** (decimales + 3) * porciones) / 10;
  };
  const gramos = ingredientes.reduce((s, i) => s + decimos(i.gramos), 0);
  return {
    gramosPorcion: dividirRedondeado(gramos, porciones) / 10,
    kcal: porPorcion("kcal100g", 1),
    proteinasG: porPorcion("proteinas100g", 2),
    carbohidratosG: porPorcion("carbohidratos100g", 2),
    grasasG: porPorcion("grasas100g", 2),
  };
}

/** Vista previa de un ítem de receta, como el snapshot de C-20: round(cantidad × valor por porción, 1). */
export function vistaPreviaReceta(receta: TotalesDeReceta, cantidadPorciones: number): ValoresItem & { gramos: number } {
  const v = (porPorcion: number) => redondear(productoExacto(cantidadPorciones, 2, porPorcion, 1), 1);
  return {
    gramos: v(receta.gramosPorcion),
    kcal: v(receta.kcal),
    proteinasG: v(receta.proteinasG),
    carbohidratosG: v(receta.carbohidratosG),
    grasasG: v(receta.grasasG),
  };
}
