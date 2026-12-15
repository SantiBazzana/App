import { describe, expect, it } from "vitest";
import { configuracionOpenFoodFacts, consultarProducto } from "../_compartido/open-food-facts";

/**
 * C-45 (tarea 3.1): cliente HTTP de Open Food Facts. El servicio externo se reemplaza por un fetch
 * de prueba (no hay base de por medio); lo de la base y la función servida va en
 * buscar-codigo-barras.test.ts contra la Supabase local.
 */

const CONFIG = { modo: "real" as const, userAgent: "AppPrueba/1.0", urlBase: "https://off.test", timeoutMs: 6000 };

function respuesta(cuerpo: unknown, estado = 200): Response {
  return new Response(typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo), { status: estado });
}

describe("configuracionOpenFoodFacts", () => {
  const leer = (vars: Record<string, string>) => (nombre: string) => vars[nombre];

  it("en real pide un User-Agent propio y usa la API oficial con 6 s de espera", () => {
    expect(configuracionOpenFoodFacts(leer({ OFF_USER_AGENT: " AppGimnasios/1.0 " }))).toEqual({
      modo: "real",
      userAgent: "AppGimnasios/1.0",
      urlBase: "https://world.openfoodfacts.org",
      timeoutMs: 6000,
    });
    expect(configuracionOpenFoodFacts(leer({}))).toBeNull();
    expect(configuracionOpenFoodFacts(leer({ OFF_USER_AGENT: "   " }))).toBeNull();
  });

  it("el simulado solo vale en una Supabase local", () => {
    expect(configuracionOpenFoodFacts(leer({ OFF_MODO: "simulado", SUPABASE_URL: "http://127.0.0.1:54321" }))?.modo).toBe("simulado");
    expect(configuracionOpenFoodFacts(leer({ OFF_MODO: "simulado", SUPABASE_URL: "https://abc.supabase.co", OFF_USER_AGENT: "x" }))?.modo).toBe("real");
    expect(configuracionOpenFoodFacts(leer({ OFF_MODO: "simulado", SUPABASE_URL: "https://abc.supabase.co" }))).toBeNull();
  });
});

describe("consultarProducto (real)", () => {
  it("devuelve el producto y pide solo los campos necesarios con el User-Agent", async () => {
    let url = "";
    let encabezados: HeadersInit | undefined;
    const pedir = (async (entrada: string | URL | Request, init?: RequestInit) => {
      url = String(entrada);
      encabezados = init?.headers;
      return respuesta({ code: "7790742014122", status: 1, product: { product_name: "Crema", brands: "Marca" } });
    }) as typeof fetch;
    const r = await consultarProducto("7790742014122", CONFIG, pedir);
    expect(r).toEqual({ estado: "encontrado", producto: { product_name: "Crema", brands: "Marca" } });
    expect(url).toContain("https://off.test/api/v2/product/7790742014122?fields=");
    expect(url).toContain("nutriments");
    expect(JSON.stringify(encabezados)).toContain("AppPrueba/1.0");
  });

  it("no encontrado: status 0 del servicio o 404", async () => {
    expect(await consultarProducto("7790000000001", CONFIG, (async () => respuesta({ status: 0, status_verbose: "product not found" })) as typeof fetch))
      .toEqual({ estado: "no_encontrado" });
    expect(await consultarProducto("7790000000001", CONFIG, (async () => respuesta({ status: 0 }, 404)) as typeof fetch))
      .toEqual({ estado: "no_encontrado" });
  });

  it("no disponible: error del servicio, límite de consultas, red caída, tiempo agotado o respuesta rota", async () => {
    const casos: Array<typeof fetch> = [
      (async () => respuesta("error", 500)) as typeof fetch,
      (async () => respuesta("demasiadas", 429)) as typeof fetch,
      (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
      (async () => {
        throw new DOMException("timeout", "TimeoutError");
      }) as typeof fetch,
      (async () => respuesta("<html>no es json</html>")) as typeof fetch,
      (async () => respuesta({ status: 1 })) as typeof fetch,
    ];
    for (const pedir of casos) {
      expect(await consultarProducto("7790000000001", CONFIG, pedir)).toEqual({ estado: "no_disponible" });
    }
  });
});

describe("consultarProducto (simulado)", () => {
  const SIMULADO = { modo: "simulado" as const, userAgent: "", urlBase: "", timeoutMs: 6000 };
  const sinRed = (async () => {
    throw new Error("el simulado no sale a internet");
  }) as typeof fetch;

  it("responde por código sin salir a internet: completo, sin tabla, caído y desconocido", async () => {
    const completo = await consultarProducto("7790742014122", SIMULADO, sinRed);
    expect(completo.estado).toBe("encontrado");
    expect((await consultarProducto("7790580143701", SIMULADO, sinRed)).estado).toBe("encontrado");
    expect(await consultarProducto("7790000000010", SIMULADO, sinRed)).toEqual({ estado: "no_disponible" });
    expect(await consultarProducto("7799999999992", SIMULADO, sinRed)).toEqual({ estado: "no_encontrado" });
  });
});
