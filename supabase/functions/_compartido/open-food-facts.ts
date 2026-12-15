// C-45 (D4): cliente de la API de producto de Open Food Facts. Sin globales de Deno: lo importan la
// Edge Function y sus tests. La consulta por código no pide cuenta; la búsqueda sí, y no se usa.

import type { ProductoOpenFoodFacts } from "../../../packages/shared/src/alimentos/open-food-facts.ts";

export interface ConfiguracionOpenFoodFacts {
  modo: "real" | "simulado";
  userAgent: string;
  urlBase: string;
  timeoutMs: number;
}

export type ResultadoConsulta =
  | { estado: "encontrado"; producto: ProductoOpenFoodFacts }
  | { estado: "no_encontrado" }
  | { estado: "no_disponible" };

const URL_BASE = "https://world.openfoodfacts.org";
const ESPERA_MAXIMA_MS = 6000;
const CAMPOS = [
  "product_name",
  "product_name_es",
  "generic_name_es",
  "brands",
  "categories_tags",
  "nutriments",
  "serving_quantity",
  "serving_quantity_unit",
].join(",");
const HOSTS_LOCALES = new Set(["127.0.0.1", "localhost", "[::1]", "::1", "kong"]);

function esLocal(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return HOSTS_LOCALES.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * `OFF_USER_AGENT` identifica a la app ante Open Food Facts (ellos lo piden; sin datos de personas).
 * `OFF_MODO=simulado` responde sin salir a internet y solo vale en una Supabase local. `null` si
 * falta el User-Agent: la función responde `no_disponible` sin gastar una consulta.
 */
export function configuracionOpenFoodFacts(leer: (nombre: string) => string | undefined): ConfiguracionOpenFoodFacts | null {
  const userAgent = leer("OFF_USER_AGENT")?.trim() ?? "";
  if (leer("OFF_MODO")?.trim() === "simulado" && esLocal(leer("SUPABASE_URL"))) {
    return { modo: "simulado", userAgent: "", urlBase: "", timeoutMs: ESPERA_MAXIMA_MS };
  }
  if (!userAgent) return null;
  return { modo: "real", userAgent, urlBase: URL_BASE, timeoutMs: ESPERA_MAXIMA_MS };
}

// Productos del simulado (respuestas reales de Open Food Facts, recortadas).
const SIMULADOS: Record<string, ProductoOpenFoodFacts | "caido"> = {
  // Completo, con porción de 15 ml.
  "7790742014122": {
    brands: "MASTELLONE HNOS. S.A.",
    categories_tags: [],
    product_name: "Crema serenísima Batir 520 3263376",
    product_name_es: "Crema serenísima Batir 520 3263376",
    serving_quantity: 15,
    serving_quantity_unit: "ml",
    nutriments: {
      "energy-kcal_100g": 340,
      proteins_100g: 0,
      carbohydrates_100g: 0,
      fat_100g: 36,
      sodium_100g: 0.0413333333333333,
    },
  },
  // Sin tabla nutricional: incompleto.
  "7790580143701": { product_name: "Gelatina uva - Arcor" },
  // Open Food Facts caído.
  "7790000000010": "caido",
};

export async function consultarProducto(
  codigo: string,
  config: ConfiguracionOpenFoodFacts,
  pedir: typeof fetch = fetch,
): Promise<ResultadoConsulta> {
  if (config.modo === "simulado") {
    const producto = SIMULADOS[codigo];
    if (producto === "caido") return { estado: "no_disponible" };
    return producto ? { estado: "encontrado", producto } : { estado: "no_encontrado" };
  }

  try {
    const respuesta = await pedir(`${config.urlBase}/api/v2/product/${encodeURIComponent(codigo)}?fields=${CAMPOS}`, {
      headers: { "User-Agent": config.userAgent, Accept: "application/json" },
      signal: AbortSignal.timeout(config.timeoutMs),
    });
    if (respuesta.status === 404) return { estado: "no_encontrado" };
    if (!respuesta.ok) return { estado: "no_disponible" };
    const cuerpo: unknown = await respuesta.json();
    if (typeof cuerpo !== "object" || cuerpo === null) return { estado: "no_disponible" };
    const { status, product } = cuerpo as { status?: unknown; product?: unknown };
    if (status === 0) return { estado: "no_encontrado" };
    if (status !== 1 || typeof product !== "object" || product === null) return { estado: "no_disponible" };
    return { estado: "encontrado", producto: product as ProductoOpenFoodFacts };
  } catch {
    return { estado: "no_disponible" };
  }
}
