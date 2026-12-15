import { MOMENTOS_COMIDA, type MomentoComida } from "../dominio/enums.ts";
import { redondear } from "../util/redondear.ts";

/**
 * Diario de comidas (C-23, design D4): totales del día, progreso contra la meta y vista previa de
 * un ítem antes de guardarlo. La vista previa repite el cálculo del trigger de snapshot de C-20
 * (gramos redondeados primero, después los valores, a un decimal); el valor guardado es siempre el
 * de la base.
 */

export interface ValoresItem {
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
}

export interface ItemDelDia extends ValoresItem {
  momento: MomentoComida;
}

export interface TotalesDelDia {
  total: ValoresItem;
  porMomento: Record<MomentoComida, ValoresItem>;
}

const CAMPOS = ["kcal", "proteinasG", "carbohidratosG", "grasasG"] as const;
const cero = (): ValoresItem => ({ kcal: 0, proteinasG: 0, carbohidratosG: 0, grasasG: 0 });

/** Suma en centésimos para que la suma de decimales no acumule errores de punto flotante. */
function sumar(items: readonly ValoresItem[]): ValoresItem {
  const centesimos = cero();
  for (const i of items) for (const c of CAMPOS) centesimos[c] += Math.round(i[c] * 100);
  const r = cero();
  for (const c of CAMPOS) r[c] = redondear(centesimos[c] / 100, 1);
  return r;
}

export function totalesDelDia(items: readonly ItemDelDia[]): TotalesDelDia {
  const porMomento = Object.fromEntries(
    MOMENTOS_COMIDA.map((m) => [m, sumar(items.filter((i) => i.momento === m))]),
  ) as Record<MomentoComida, ValoresItem>;
  return { total: sumar(items), porMomento };
}

export interface Progreso {
  consumido: number;
  meta: number | null;
  /** Meta − consumido; negativo cuando se pasó. Null sin meta. */
  restante: number | null;
  /** Consumido sobre la meta, en %, entero y sin tope. Null sin meta. */
  porcentaje: number | null;
}

export type ProgresoDelDia = Record<keyof ValoresItem, Progreso>;

export function progresoContraMeta(total: ValoresItem, meta: ValoresItem | null): ProgresoDelDia {
  const uno = (c: keyof ValoresItem): Progreso => {
    const m = meta && meta[c] > 0 ? meta[c] : null;
    return {
      consumido: total[c],
      meta: m,
      restante: m === null ? null : redondear(m - total[c], 1),
      porcentaje: m === null ? null : redondear((total[c] / m) * 100, 0),
    };
  };
  return { kcal: uno("kcal"), proteinasG: uno("proteinasG"), carbohidratosG: uno("carbohidratosG"), grasasG: uno("grasasG") };
}

export interface ValoresPor100g {
  kcal100g: number;
  proteinas100g: number;
  carbohidratos100g: number;
  grasas100g: number;
}

export type CantidadItem = { gramos: number } | { porcionGramos: number; cantidad: number };

/**
 * a × b con los decimales que guarda la base, calculado con enteros: en coma flotante 1,5 × 33,3
 * da 49,9499… y no los 49,95 exactos de Postgres.
 */
export function productoExacto(a: number, decimalesA: number, b: number, decimalesB: number): number {
  const enteroA = Math.round(a * 10 ** decimalesA);
  const enteroB = Math.round(b * 10 ** decimalesB);
  return (enteroA * enteroB) / 10 ** (decimalesA + decimalesB);
}

export function vistaPreviaItem(alimento: ValoresPor100g, cantidad: CantidadItem): ValoresItem & { gramos: number } {
  // Como la base: cantidad numeric(6,2) × porción numeric(6,1), redondeado a 0,1 g.
  const gramos =
    "gramos" in cantidad ? redondear(cantidad.gramos, 1) : redondear(productoExacto(cantidad.cantidad, 2, cantidad.porcionGramos, 1), 1);
  // Valor por 100 g × gramos / 100 (kcal numeric(5,1); macros numeric(5,2)).
  const valor = (por100g: number, decimales: number) => redondear(productoExacto(por100g, decimales, gramos, 1) / 100, 1);
  return {
    gramos,
    kcal: valor(alimento.kcal100g, 1),
    proteinasG: valor(alimento.proteinas100g, 2),
    carbohidratosG: valor(alimento.carbohidratos100g, 2),
    grasasG: valor(alimento.grasas100g, 2),
  };
}
