import { describe, expect, it } from "vitest";
import {
  ESQUEMA_JSON_RESPUESTA_MODELO,
  ErrorVision,
  PROMPT_SISTEMA_ANALISIS,
  type PedidoVision,
} from "../../../packages/shared/src/ia-fotos/analisis";
import { jpegDePrueba } from "../../../packages/shared/src/ia-fotos/pruebas";
import {
  comentarioJpeg,
  configuracionVision,
  crearProveedor,
  type FetchVision,
} from "../_compartido/vision/proveedores";

/**
 * C-28 (tarea 3.1): adaptadores de los proveedores de visión con un `fetch` falso. No usan la red
 * ni la Supabase local; viven acá para correr con `pnpm test:funciones`.
 */

const IMAGEN = btoa(String.fromCharCode(...jpegDePrueba(640, 480)));
const PEDIDO: PedidoVision = {
  sistema: PROMPT_SISTEMA_ANALISIS,
  texto: "Analizá esta foto de comida.",
  correccion: null,
  imagenBase64: IMAGEN,
  esquema: ESQUEMA_JSON_RESPUESTA_MODELO,
  intento: 1,
};
const JSON_MODELO = JSON.stringify({ hay_comida: false, alimentos: [], ocultos_probables: [] });

interface Llamada {
  url: string;
  headers: Record<string, string>;
  cuerpo: Record<string, unknown>;
}

function fetchFalso(status: number, cuerpo: unknown, llamadas: Llamada[] = []): FetchVision {
  return async (url, init) => {
    llamadas.push({ url, headers: init.headers, cuerpo: JSON.parse(init.body) as Record<string, unknown> });
    return { ok: status >= 200 && status < 300, status, json: async () => cuerpo };
  };
}

async function fallaDe(promesa: Promise<unknown>): Promise<ErrorVision> {
  try {
    await promesa;
  } catch (e) {
    if (e instanceof ErrorVision) return e;
    throw e;
  }
  throw new Error("se esperaba un ErrorVision");
}

describe("configuración por variables de entorno (D10)", () => {
  const entorno = (valores: Record<string, string>) => (nombre: string) => valores[nombre];

  it("sin proveedor o sin modelo no hay configuración", () => {
    expect(configuracionVision(entorno({}))).toBeNull();
    expect(configuracionVision(entorno({ VISION_PROVIDER: "anthropic" }))).toBeNull();
  });

  it("un modelo sin precio no se puede usar", () => {
    expect(configuracionVision(entorno({ VISION_PROVIDER: "anthropic", VISION_MODEL: "otro", VISION_API_KEY: "k" }))).toBeNull();
  });

  it("un proveedor real necesita la clave", () => {
    expect(configuracionVision(entorno({ VISION_PROVIDER: "openai", VISION_MODEL: "gpt-5.4-mini" }))).toBeNull();
    expect(configuracionVision(entorno({ VISION_PROVIDER: "openai", VISION_MODEL: "gpt-5.4-mini", VISION_API_KEY: "k" })))
      .toEqual({ proveedor: "openai", modelo: "gpt-5.4-mini", clave: "k" });
  });

  it("el simulado solo funciona contra una Supabase local", () => {
    const simulado = { VISION_PROVIDER: "simulado", VISION_MODEL: "simulado" };
    expect(configuracionVision(entorno({ ...simulado, SUPABASE_URL: "http://kong:8000" }))?.proveedor).toBe("simulado");
    expect(configuracionVision(entorno({ ...simulado, SUPABASE_URL: "http://127.0.0.1:54321" }))?.proveedor).toBe("simulado");
    expect(configuracionVision(entorno({ ...simulado, SUPABASE_URL: "https://abc.supabase.co" }))).toBeNull();
  });
});

describe("Anthropic", () => {
  it("manda la imagen en base64 con salida estructurada y lee texto y tokens", async () => {
    const llamadas: Llamada[] = [];
    const proveedor = crearProveedor(
      { proveedor: "anthropic", modelo: "claude-haiku-5-5", clave: "clave-falsa" },
      fetchFalso(200, { content: [{ type: "text", text: JSON_MODELO }], stop_reason: "end_turn", usage: { input_tokens: 1200, output_tokens: 80 } }, llamadas),
    );
    const r = await proveedor.pedir({ ...PEDIDO, correccion: "corregí" });

    expect(r).toEqual({ texto: JSON_MODELO, tokensEntrada: 1200, tokensSalida: 80 });
    const [llamada] = llamadas;
    expect(llamada?.url).toBe("https://api.anthropic.com/v1/messages");
    expect(llamada?.headers["x-api-key"]).toBe("clave-falsa");
    expect(llamada?.cuerpo).toMatchObject({
      model: "claude-haiku-5-5",
      system: PROMPT_SISTEMA_ANALISIS,
      output_config: { format: { type: "json_schema", schema: ESQUEMA_JSON_RESPUESTA_MODELO } },
    });
    const contenido = JSON.stringify(llamada?.cuerpo.messages);
    expect(contenido).toContain('"media_type":"image/jpeg"');
    expect(contenido).toContain("corregí");
  });

  it("429 y 5xx son reintentables; otro 4xx no", async () => {
    const config = { proveedor: "anthropic" as const, modelo: "claude-haiku-5-5", clave: "k" };
    expect(await fallaDe(crearProveedor(config, fetchFalso(429, {})).pedir(PEDIDO))).toMatchObject({ causa: "LIMITE", reintentable: true });
    expect(await fallaDe(crearProveedor(config, fetchFalso(529, {})).pedir(PEDIDO))).toMatchObject({ causa: "SERVIDOR", reintentable: true });
    expect(await fallaDe(crearProveedor(config, fetchFalso(400, {})).pedir(PEDIDO))).toMatchObject({ causa: "RECHAZO", reintentable: false });
  });

  it("un rechazo del modelo es final", async () => {
    const proveedor = crearProveedor(
      { proveedor: "anthropic", modelo: "claude-haiku-5-5", clave: "k" },
      fetchFalso(200, { content: [], stop_reason: "refusal", usage: { input_tokens: 10, output_tokens: 0 } }),
    );
    expect(await fallaDe(proveedor.pedir(PEDIDO))).toMatchObject({ causa: "RECHAZO", reintentable: false });
  });
});

describe("Google", () => {
  it("usa inlineData y responseJsonSchema y suma los tokens de razonamiento a la salida", async () => {
    const llamadas: Llamada[] = [];
    const proveedor = crearProveedor(
      { proveedor: "google", modelo: "gemini-3.6-flash", clave: "clave-falsa" },
      fetchFalso(200, {
        candidates: [{ content: { parts: [{ text: JSON_MODELO }] } }],
        usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 70, thoughtsTokenCount: 30 },
      }, llamadas),
    );
    const r = await proveedor.pedir(PEDIDO);
    expect(r).toEqual({ texto: JSON_MODELO, tokensEntrada: 900, tokensSalida: 100 });
    expect(llamadas[0]?.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent");
    expect(llamadas[0]?.headers["x-goog-api-key"]).toBe("clave-falsa");
    expect(llamadas[0]?.cuerpo).toMatchObject({
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: ESQUEMA_JSON_RESPUESTA_MODELO },
    });
    expect(JSON.stringify(llamadas[0]?.cuerpo.contents)).toContain('"mimeType":"image/jpeg"');
  });

  it("503 es reintentable", async () => {
    const config = { proveedor: "google" as const, modelo: "gemini-3.6-flash", clave: "k" };
    expect(await fallaDe(crearProveedor(config, fetchFalso(503, {})).pedir(PEDIDO))).toMatchObject({ causa: "SERVIDOR", reintentable: true });
  });
});

describe("OpenAI", () => {
  it("usa la Responses API con json_schema estricto", async () => {
    const llamadas: Llamada[] = [];
    const proveedor = crearProveedor(
      { proveedor: "openai", modelo: "gpt-5.4-mini", clave: "clave-falsa" },
      fetchFalso(200, {
        output: [{ type: "reasoning" }, { type: "message", content: [{ type: "output_text", text: JSON_MODELO }] }],
        usage: { input_tokens: 1100, output_tokens: 60 },
      }, llamadas),
    );
    const r = await proveedor.pedir(PEDIDO);
    expect(r).toEqual({ texto: JSON_MODELO, tokensEntrada: 1100, tokensSalida: 60 });
    expect(llamadas[0]?.url).toBe("https://api.openai.com/v1/responses");
    expect(llamadas[0]?.headers.Authorization).toBe("Bearer clave-falsa");
    expect(llamadas[0]?.cuerpo).toMatchObject({
      model: "gpt-5.4-mini",
      instructions: PROMPT_SISTEMA_ANALISIS,
      text: { format: { type: "json_schema", strict: true, schema: ESQUEMA_JSON_RESPUESTA_MODELO } },
    });
    expect(JSON.stringify(llamadas[0]?.cuerpo.input)).toContain("data:image/jpeg;base64,");
  });
});

describe("errores de red y timeout", () => {
  it("un fetch que falla es RED y un aborto por tiempo es TIMEOUT", async () => {
    const config = { proveedor: "openai" as const, modelo: "gpt-5.4-mini", clave: "k" };
    const caido: FetchVision = async () => {
      throw new TypeError("fetch failed");
    };
    const lento: FetchVision = async () => {
      throw new DOMException("tiempo agotado", "TimeoutError");
    };
    expect(await fallaDe(crearProveedor(config, caido).pedir(PEDIDO))).toMatchObject({ causa: "RED", reintentable: true });
    expect(await fallaDe(crearProveedor(config, lento).pedir(PEDIDO))).toMatchObject({ causa: "TIMEOUT", reintentable: true });
  });
});

describe("proveedor simulado (local y CI)", () => {
  const simulado = (escenario: string) => {
    const imagen = btoa(String.fromCharCode(...jpegDePrueba(640, 480, `simulado:${escenario}`)));
    return (intento: number, correccion: string | null = null) =>
      crearProveedor({ proveedor: "simulado", modelo: "simulado", clave: "" }).pedir({ ...PEDIDO, imagenBase64: imagen, intento, correccion });
  };

  it("lee el escenario del comentario del JPEG", () => {
    expect(comentarioJpeg(jpegDePrueba(10, 10, "simulado:sin_comida"))).toBe("simulado:sin_comida");
    expect(comentarioJpeg(jpegDePrueba(10, 10))).toBeNull();
  });

  it("sin escenario devuelve un plato de milanesa con puré", async () => {
    const r = await crearProveedor({ proveedor: "simulado", modelo: "simulado", clave: "" }).pedir(PEDIDO);
    expect(JSON.parse(r.texto)).toMatchObject({ hay_comida: true });
    expect(r.texto).toContain("milanesa de carne");
  });

  it("falla hasta el intento indicado con la causa indicada", async () => {
    const pedir = simulado("falla:1:TIMEOUT");
    expect(await fallaDe(pedir(1))).toMatchObject({ causa: "TIMEOUT", reintentable: true });
    expect((await pedir(2)).texto).toContain("milanesa");
  });

  it("json_invalido_una_vez se corrige con el segundo pedido", async () => {
    const pedir = simulado("json_invalido_una_vez");
    expect((await pedir(1)).texto).not.toMatch(/^\{/);
    expect((await pedir(1, "corregí")).texto).toContain("milanesa");
  });

  it("rechazo es final", async () => {
    expect(await fallaDe(simulado("rechazo")(1))).toMatchObject({ causa: "RECHAZO", reintentable: false });
  });
});
