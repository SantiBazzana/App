import type { CategoriaAlimento } from "../dominio/enums.ts";

/**
 * Producto de Open Food Facts → alimento de la base (C-45, design D5). Sin dependencias en tiempo
 * de ejecución: lo importa también la Edge Function `buscar-codigo-barras` (Deno).
 *
 * Es «completo» cuando tiene nombre y kcal, proteínas, carbohidratos y grasas por 100 g dentro de
 * los rangos que acepta la base (checks de `alimento`, C-20). Un valor fuera de rango se trata como
 * faltante: Open Food Facts lo carga la comunidad y a veces trae errores de tipeo.
 */

export interface ProductoOpenFoodFacts {
  code?: string;
  product_name?: string;
  product_name_es?: string;
  generic_name_es?: string;
  brands?: string;
  categories_tags?: string[];
  serving_quantity?: number | string;
  serving_quantity_unit?: string;
  nutriments?: Record<string, number | string | undefined>;
}

export type NutrienteFaltante = "kcal" | "proteinas" | "carbohidratos" | "grasas";

export interface ProductoMapeado {
  codigo: string | null;
  nombre: string | null;
  marca: string | null;
  categoria: CategoriaAlimento;
  kcal100g: number | null;
  proteinas100g: number | null;
  carbohidratos100g: number | null;
  grasas100g: number | null;
  fibra100g: number | null;
  azucares100g: number | null;
  sodioMg100g: number | null;
  porcion: { nombre: "porción"; gramos: number } | null;
  completo: boolean;
  faltan: NutrienteFaltante[];
}

const NOMBRE_MAXIMO = 120;
const MARCA_MAXIMA = 80;
const KJ_POR_KCAL = 4.184;
const PORCION_MAXIMA_G = 2000;

const redondear = (valor: number, decimales: number): number => {
  const f = 10 ** decimales;
  return Math.round(valor * f) / f;
};

function numero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor === "string" && valor.trim() !== "") {
    const n = Number(valor.trim().replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const enRango = (valor: number | null, maximo: number): number | null =>
  valor !== null && valor >= 0 && valor <= maximo ? valor : null;

const texto = (valor: unknown, maximo: number): string | null => {
  if (typeof valor !== "string") return null;
  const limpio = valor.trim();
  return limpio === "" ? null : limpio.slice(0, maximo).trim();
};

const CATEGORIAS: Record<string, CategoriaAlimento> = {
  beverages: "bebidas",
  dairies: "lacteos",
  milks: "lacteos",
  cheeses: "lacteos",
  yogurts: "lacteos",
  snacks: "snacks",
  biscuits: "snacks",
  crackers: "snacks",
  chips: "snacks",
  chocolates: "azucares_y_dulces",
  confectioneries: "azucares_y_dulces",
  candies: "azucares_y_dulces",
  desserts: "azucares_y_dulces",
  jams: "azucares_y_dulces",
  "cereals-and-their-products": "cereales_y_derivados",
  "breakfast-cereals": "cereales_y_derivados",
  breads: "cereales_y_derivados",
  pastas: "cereales_y_derivados",
  rices: "cereales_y_derivados",
  flours: "cereales_y_derivados",
  "fats": "grasas_y_aceites",
  oils: "grasas_y_aceites",
  "vegetable-oils": "grasas_y_aceites",
  meats: "carnes",
  sausages: "carnes",
  hams: "carnes",
  fishes: "pescados_y_mariscos",
  seafood: "pescados_y_mariscos",
  eggs: "huevos",
  legumes: "legumbres",
  pulses: "legumbres",
  vegetables: "verduras",
  fruits: "frutas",
  nuts: "frutos_secos_y_semillas",
  "dietary-supplements": "suplementos",
  meals: "comidas_preparadas",
};

function categoriaDe(etiquetas: readonly string[] | undefined): CategoriaAlimento {
  for (const etiqueta of etiquetas ?? []) {
    const categoria = CATEGORIAS[etiqueta.replace(/^[a-z]{2}:/, "")];
    if (categoria) return categoria;
  }
  return "otros";
}

function porcionDe(p: ProductoOpenFoodFacts): ProductoMapeado["porcion"] {
  const unidad = p.serving_quantity_unit?.trim().toLowerCase();
  if (unidad !== "g" && unidad !== "ml") return null;
  const cantidad = numero(p.serving_quantity);
  if (cantidad === null || cantidad < 1 || cantidad > PORCION_MAXIMA_G) return null;
  return { nombre: "porción", gramos: cantidad };
}

export function mapearProductoOpenFoodFacts(p: ProductoOpenFoodFacts): ProductoMapeado {
  const n = p.nutriments ?? {};
  const nombre = texto(p.product_name_es, NOMBRE_MAXIMO) ?? texto(p.generic_name_es, NOMBRE_MAXIMO) ?? texto(p.product_name, NOMBRE_MAXIMO);
  const marca = texto((p.brands ?? "").split(",")[0], MARCA_MAXIMA);

  const kcalDirecta = numero(n["energy-kcal_100g"]);
  const kj = numero(n["energy-kj_100g"]);
  const kcalBruta = kcalDirecta ?? (kj !== null ? kj / KJ_POR_KCAL : null);
  const kcal = enRango(kcalBruta, 900);
  const proteinas = enRango(numero(n["proteins_100g"]), 100);
  const carbohidratos = enRango(numero(n["carbohydrates_100g"]), 100);
  const grasas = enRango(numero(n["fat_100g"]), 100);
  const fibra = enRango(numero(n["fiber_100g"]), 100);
  const azucares = enRango(numero(n["sugars_100g"]), 100);
  const sodioG = numero(n["sodium_100g"]);
  const salG = numero(n["salt_100g"]);
  const sodioMg = sodioG !== null ? sodioG * 1000 : salG !== null ? (salG / 2.5) * 1000 : null;

  const faltan: NutrienteFaltante[] = [];
  if (kcal === null) faltan.push("kcal");
  if (proteinas === null) faltan.push("proteinas");
  if (carbohidratos === null) faltan.push("carbohidratos");
  if (grasas === null) faltan.push("grasas");

  const r = (v: number | null, d: number) => (v === null ? null : redondear(v, d));
  return {
    codigo: texto(p.code, 14),
    nombre,
    marca,
    categoria: categoriaDe(p.categories_tags),
    kcal100g: r(kcal, 1),
    proteinas100g: r(proteinas, 2),
    carbohidratos100g: r(carbohidratos, 2),
    grasas100g: r(grasas, 2),
    fibra100g: r(fibra, 2),
    azucares100g: r(azucares, 2),
    sodioMg100g: r(enRango(sodioMg, 100000), 1),
    porcion: porcionDe(p),
    completo: nombre !== null && faltan.length === 0,
    faltan,
  };
}
