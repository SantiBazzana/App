import { categoriaAlimentoSchema, type CategoriaAlimento } from "../dominio/enums";
import { indicesDeColumnas, partirLineaCsv } from "../util/csv";
import { redondear } from "../util/redondear";
import type { AlimentoImportado } from "./importacion";

/**
 * USDA FoodData Central (C-21, design D1). La lista elegida (`data/alimentos/usda/catalogo.csv`) es
 * nuestra: nombre en español rioplatense, categoría, sinónimos y porciones. Los valores por 100 g salen
 * de la descarga oficial (`nutrient.csv` y `food_nutrient.csv`), nunca tipeados.
 */

export interface PorcionCasera {
  nombre: string;
  gramos: number;
}

export interface EntradaListaUsda {
  fdcId: string;
  nombre: string;
  categoria: CategoriaAlimento;
  sinonimos: string[];
  porciones: PorcionCasera[];
}

export type MotivoListaUsda =
  | "COLUMNAS_FALTANTES"
  | "FDC_ID_INVALIDO"
  | "NOMBRE_VACIO"
  | "CATEGORIA_INVALIDA"
  | "PORCION_INVALIDA"
  | "FDC_ID_REPETIDO";

export interface ErrorListaUsda {
  linea: number;
  motivo: MotivoListaUsda;
}

export type ResultadoListaUsda = { ok: true; valor: EntradaListaUsda[] } | { ok: false; errores: ErrorListaUsda[] };

const separarLista = (texto: string) =>
  texto
    .split("|")
    .map((s) => s.trim())
    .filter((s) => s !== "");

/** `taza:160|plato:250` → porciones; null si alguna no tiene nombre o gramos > 0. */
export function leerPorciones(texto: string): PorcionCasera[] | null {
  const porciones: PorcionCasera[] = [];
  for (const parte of separarLista(texto)) {
    const [nombre, gramos] = parte.split(":").map((s) => s.trim());
    const g = Number((gramos ?? "").replace(",", "."));
    if (!nombre || !gramos || !Number.isFinite(g) || g <= 0) return null;
    porciones.push({ nombre, gramos: g });
  }
  return porciones;
}

/** Lee la lista elegida (CSV con coma: `fdc_id,nombre,categoria,sinonimos,porciones`). */
export function leerListaUsda(texto: string): ResultadoListaUsda {
  const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/);
  const indice = indicesDeColumnas(lineas[0] ?? "", ",", ["fdc_id", "nombre", "categoria", "sinonimos", "porciones"] as const);
  if (Object.values(indice).some((i) => i < 0)) return { ok: false, errores: [{ linea: 1, motivo: "COLUMNAS_FALTANTES" }] };

  const valor: EntradaListaUsda[] = [];
  const errores: ErrorListaUsda[] = [];
  const vistos = new Set<string>();
  lineas.forEach((linea, i) => {
    if (i === 0 || linea.trim() === "") return;
    const numero = i + 1;
    const c = partirLineaCsv(linea, ",").map((s) => s.trim());
    const fdcId = c[indice.fdc_id] ?? "";
    const nombre = c[indice.nombre] ?? "";
    const categoria = categoriaAlimentoSchema.safeParse(c[indice.categoria]);
    const porciones = leerPorciones(c[indice.porciones] ?? "");
    let motivo: MotivoListaUsda | null = null;
    if (!/^\d+$/.test(fdcId)) motivo = "FDC_ID_INVALIDO";
    else if (nombre === "") motivo = "NOMBRE_VACIO";
    else if (!categoria.success) motivo = "CATEGORIA_INVALIDA";
    else if (porciones === null) motivo = "PORCION_INVALIDA";
    else if (vistos.has(fdcId)) motivo = "FDC_ID_REPETIDO";
    if (motivo || !categoria.success || porciones === null) {
      errores.push({ linea: numero, motivo: motivo ?? "PORCION_INVALIDA" });
      return;
    }
    vistos.add(fdcId);
    valor.push({ fdcId, nombre, categoria: categoria.data, sinonimos: separarLista(c[indice.sinonimos] ?? ""), porciones });
  });
  return errores.length > 0 ? { ok: false, errores } : { ok: true, valor };
}

export type CampoNutriente = "kcal" | "proteinas" | "carbohidratos" | "grasas" | "fibra" | "azucares" | "sodioMg";

/** Nombre y unidad en `nutrient.csv` de USDA; a igual campo, gana la prioridad más baja. */
const NUTRIENTES: readonly { nombre: string; unidad: string; campo: CampoNutriente; prioridad: number }[] = [
  { nombre: "energy", unidad: "kcal", campo: "kcal", prioridad: 1 },
  { nombre: "energy (atwater general factors)", unidad: "kcal", campo: "kcal", prioridad: 2 },
  { nombre: "energy (atwater specific factors)", unidad: "kcal", campo: "kcal", prioridad: 3 },
  { nombre: "protein", unidad: "g", campo: "proteinas", prioridad: 1 },
  { nombre: "carbohydrate, by difference", unidad: "g", campo: "carbohidratos", prioridad: 1 },
  { nombre: "total lipid (fat)", unidad: "g", campo: "grasas", prioridad: 1 },
  { nombre: "fiber, total dietary", unidad: "g", campo: "fibra", prioridad: 1 },
  { nombre: "sugars, total nlea", unidad: "g", campo: "azucares", prioridad: 1 },
  { nombre: "sugars, total including nlea", unidad: "g", campo: "azucares", prioridad: 1 },
  { nombre: "total sugars", unidad: "g", campo: "azucares", prioridad: 2 },
  { nombre: "sugars, total", unidad: "g", campo: "azucares", prioridad: 3 },
  { nombre: "sodium, na", unidad: "mg", campo: "sodioMg", prioridad: 1 },
];

/** Ids de `nutrient.csv` que interesan, leídos por nombre y unidad (no se asumen los números). */
export function camposDeNutrientes(nutrientCsv: string): Map<string, { campo: CampoNutriente; prioridad: number }> {
  const lineas = nutrientCsv.replace(/^\uFEFF/, "").split(/\r?\n/);
  const indice = indicesDeColumnas(lineas[0] ?? "", ",", ["id", "name", "unit_name"] as const);
  const campos = new Map<string, { campo: CampoNutriente; prioridad: number }>();
  for (const linea of lineas.slice(1)) {
    if (linea.trim() === "") continue;
    const c = partirLineaCsv(linea, ",");
    const nombre = (c[indice.name] ?? "").trim().toLowerCase();
    const unidad = (c[indice.unit_name] ?? "").trim().toLowerCase();
    const n = NUTRIENTES.find((x) => x.nombre === nombre && x.unidad === unidad);
    if (n) campos.set((c[indice.id] ?? "").trim(), { campo: n.campo, prioridad: n.prioridad });
  }
  return campos;
}

/** Máximo de kcal por 100 g que admite el catálogo (C-20). */
export const KCAL_MAXIMAS_100G = 900;

export interface ValoresUsda {
  kcal: number;
  proteinas: number;
  carbohidratos: number;
  grasas: number;
  fibra: number | null;
  azucares: number | null;
  sodioMg: number | null;
}

/** Valores por 100 g de cada alimento, desde las filas de `food_nutrient.csv` ya filtradas. */
export function valoresDeUsda(
  filas: readonly { fdcId: string; nutrienteId: string; cantidad: number }[],
  campos: ReadonlyMap<string, { campo: CampoNutriente; prioridad: number }>,
): Map<string, ValoresUsda> {
  const elegidos = new Map<string, Map<CampoNutriente, { cantidad: number; prioridad: number }>>();
  for (const f of filas) {
    const campo = campos.get(f.nutrienteId);
    if (!campo || !Number.isFinite(f.cantidad)) continue;
    const delAlimento = elegidos.get(f.fdcId) ?? new Map<CampoNutriente, { cantidad: number; prioridad: number }>();
    const actual = delAlimento.get(campo.campo);
    if (!actual || campo.prioridad < actual.prioridad) delAlimento.set(campo.campo, { cantidad: f.cantidad, prioridad: campo.prioridad });
    elegidos.set(f.fdcId, delAlimento);
  }

  const valores = new Map<string, ValoresUsda>();
  for (const [fdcId, v] of elegidos) {
    const obligatorio = (c: CampoNutriente) => v.get(c)?.cantidad;
    const kcal = obligatorio("kcal");
    const proteinas = obligatorio("proteinas");
    const carbohidratos = obligatorio("carbohidratos");
    const grasas = obligatorio("grasas");
    if (kcal === undefined || proteinas === undefined || carbohidratos === undefined || grasas === undefined) continue;
    const opcional = (c: CampoNutriente, decimales: number) => {
      const x = v.get(c)?.cantidad;
      return x === undefined ? null : redondear(x, decimales);
    };
    valores.set(fdcId, {
      // Tope del catálogo (C-20): 100 g de grasa pura = 900 kcal. USDA informa 902 en grasas
      // animales por sus factores específicos de Atwater.
      kcal: Math.min(redondear(kcal, 1), KCAL_MAXIMAS_100G),
      proteinas: redondear(proteinas, 2),
      carbohidratos: redondear(carbohidratos, 2),
      grasas: redondear(grasas, 2),
      fibra: opcional("fibra", 2),
      azucares: opcional("azucares", 2),
      sodioMg: opcional("sodioMg", 1),
    });
  }
  return valores;
}

/** Une la lista elegida con sus valores; informa los `fdc_id` sin valores obligatorios. */
export function alimentosDeUsda(
  lista: readonly EntradaListaUsda[],
  valores: ReadonlyMap<string, ValoresUsda>,
): { alimentos: AlimentoImportado[]; sinValores: string[] } {
  const alimentos: AlimentoImportado[] = [];
  const sinValores: string[] = [];
  for (const e of lista) {
    const v = valores.get(e.fdcId);
    if (!v) {
      sinValores.push(e.fdcId);
      continue;
    }
    alimentos.push({ fuente: "usda", fuenteRef: e.fdcId, nombre: e.nombre, categoria: e.categoria, sinonimos: e.sinonimos, ...v, porciones: e.porciones });
  }
  return { alimentos, sinValores };
}
