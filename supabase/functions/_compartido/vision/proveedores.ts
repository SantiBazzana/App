// C-28 (D10): adaptadores de los proveedores de visión, todos con la misma interfaz. Usan `fetch`
// directo (sin SDK) para no cargar dependencias en el runtime de Deno. La clave del proveedor vive
// solo en las variables de entorno del servidor (regla dura 2). No usa `Deno`: se prueba en Vitest.

import {
  ErrorVision,
  PROVEEDORES_VISION,
  TIMEOUT_VISION_MS,
  precioVision,
  type PedidoVision,
  type ProveedorVision,
  type ProveedorVisionNombre,
  type RespuestaVision,
} from "../../../../packages/shared/src/ia-fotos/analisis.ts";

export interface RespuestaHttpVision {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}
export type FetchVision = (
  url: string,
  init: { method: "POST"; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<RespuestaHttpVision>;

export interface ConfiguracionVision {
  proveedor: ProveedorVisionNombre;
  modelo: string;
  clave: string;
}

const HOSTS_LOCALES = new Set(["kong", "127.0.0.1", "localhost", "host.docker.internal"]);

function esLocal(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return HOSTS_LOCALES.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * Lee `VISION_PROVIDER`, `VISION_MODEL` y `VISION_API_KEY`. `null` si falta algo, si el modelo no
 * tiene precio o si se pide el simulado fuera de una Supabase local: la función responde
 * IA_NO_CONFIGURADA sin reservar cuota.
 */
export function configuracionVision(leer: (nombre: string) => string | undefined): ConfiguracionVision | null {
  const proveedor = leer("VISION_PROVIDER")?.trim() ?? "";
  const modelo = leer("VISION_MODEL")?.trim() ?? "";
  const clave = leer("VISION_API_KEY")?.trim() ?? "";
  if (!(PROVEEDORES_VISION as readonly string[]).includes(proveedor) || !modelo) return null;
  const nombre = proveedor as ProveedorVisionNombre;
  if (!precioVision(nombre, modelo)) return null;
  if (nombre === "simulado") return esLocal(leer("SUPABASE_URL")) ? { proveedor: nombre, modelo, clave: "" } : null;
  if (!clave) return null;
  return { proveedor: nombre, modelo, clave };
}

// -----------------------------------------------------------------------------
// HTTP común
// -----------------------------------------------------------------------------

function fallaHttp(status: number): ErrorVision {
  if (status === 429) return new ErrorVision("LIMITE", true, `HTTP ${status}`);
  if (status === 408) return new ErrorVision("TIMEOUT", true, `HTTP ${status}`);
  if (status >= 500) return new ErrorVision("SERVIDOR", true, `HTTP ${status}`);
  return new ErrorVision("RECHAZO", false, `HTTP ${status}`);
}

async function pedirJson(
  fetchVision: FetchVision,
  url: string,
  headers: Record<string, string>,
  cuerpo: unknown,
): Promise<unknown> {
  let respuesta: RespuestaHttpVision;
  try {
    respuesta = await fetchVision(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(TIMEOUT_VISION_MS),
    });
  } catch (error) {
    const nombre = error instanceof Error || error instanceof DOMException ? error.name : "";
    if (nombre === "TimeoutError" || nombre === "AbortError") throw new ErrorVision("TIMEOUT", true);
    throw new ErrorVision("RED", true, String(error));
  }
  if (!respuesta.ok) throw fallaHttp(respuesta.status);
  try {
    return await respuesta.json();
  } catch {
    throw new ErrorVision("SERVIDOR", true, "respuesta sin JSON");
  }
}

function objeto(valor: unknown): Record<string, unknown> {
  return typeof valor === "object" && valor !== null ? (valor as Record<string, unknown>) : {};
}
function lista(valor: unknown): unknown[] {
  return Array.isArray(valor) ? valor : [];
}
function numero(valor: unknown): number {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : 0;
}
function textoDe(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

function textosDelPedido(pedido: PedidoVision): string[] {
  return pedido.correccion ? [pedido.texto, pedido.correccion] : [pedido.texto];
}

// -----------------------------------------------------------------------------
// Anthropic (Messages API, salida estructurada)
// -----------------------------------------------------------------------------

async function pedirAnthropic(config: ConfiguracionVision, f: FetchVision, pedido: PedidoVision): Promise<RespuestaVision> {
  const crudo = objeto(await pedirJson(f, "https://api.anthropic.com/v1/messages", {
    "x-api-key": config.clave,
    "anthropic-version": "2026-10-21",
  }, {
    model: config.modelo,
    max_tokens: 4000,
    system: pedido.sistema,
    messages: [{
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: pedido.imagenBase64 } },
        ...textosDelPedido(pedido).map((text) => ({ type: "text", text })),
      ],
    }],
    output_config: { effort: "low", format: { type: "json_schema", schema: pedido.esquema } },
  }));
  if (crudo.stop_reason === "refusal") throw new ErrorVision("RECHAZO", false, "el modelo rechazó el pedido");
  const texto = lista(crudo.content)
    .map(objeto)
    .filter((b) => b.type === "text")
    .map((b) => textoDe(b.text))
    .join("");
  const uso = objeto(crudo.usage);
  return { texto, tokensEntrada: numero(uso.input_tokens), tokensSalida: numero(uso.output_tokens) };
}

// -----------------------------------------------------------------------------
// Google (Gemini generateContent con JSON Schema)
// -----------------------------------------------------------------------------

async function pedirGoogle(config: ConfiguracionVision, f: FetchVision, pedido: PedidoVision): Promise<RespuestaVision> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.modelo)}:generateContent`;
  const crudo = objeto(await pedirJson(f, url, { "x-goog-api-key": config.clave }, {
    systemInstruction: { parts: [{ text: pedido.sistema }] },
    contents: [{
      role: "user",
      parts: [
        { inlineData: { mimeType: "image/jpeg", data: pedido.imagenBase64 } },
        ...textosDelPedido(pedido).map((text) => ({ text })),
      ],
    }],
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: pedido.esquema },
  }));
  const [candidato] = lista(crudo.candidates).map(objeto);
  const texto = lista(objeto(candidato?.content).parts).map((p) => textoDe(objeto(p).text)).join("");
  const uso = objeto(crudo.usageMetadata);
  // Gemini cobra el razonamiento como salida.
  return {
    texto,
    tokensEntrada: numero(uso.promptTokenCount),
    tokensSalida: numero(uso.candidatesTokenCount) + numero(uso.thoughtsTokenCount),
  };
}

// -----------------------------------------------------------------------------
// OpenAI (Responses API con json_schema estricto)
// -----------------------------------------------------------------------------

async function pedirOpenAi(config: ConfiguracionVision, f: FetchVision, pedido: PedidoVision): Promise<RespuestaVision> {
  const crudo = objeto(await pedirJson(f, "https://api.openai.com/v1/responses", {
    Authorization: `Bearer ${config.clave}`,
  }, {
    model: config.modelo,
    instructions: pedido.sistema,
    input: [{
      role: "user",
      content: [
        { type: "input_image", image_url: `data:image/jpeg;base64,${pedido.imagenBase64}` },
        ...textosDelPedido(pedido).map((text) => ({ type: "input_text", text })),
      ],
    }],
    text: { format: { type: "json_schema", name: "analisis_de_comida", strict: true, schema: pedido.esquema } },
  }));
  const texto = lista(crudo.output)
    .map(objeto)
    .filter((o) => o.type === "message")
    .flatMap((o) => lista(o.content).map(objeto))
    .filter((c) => c.type === "output_text")
    .map((c) => textoDe(c.text))
    .join("");
  const uso = objeto(crudo.usage);
  return { texto, tokensEntrada: numero(uso.input_tokens), tokensSalida: numero(uso.output_tokens) };
}

// -----------------------------------------------------------------------------
// Simulado (solo Supabase local y CI): el escenario va en el comentario del JPEG
// -----------------------------------------------------------------------------

/** Texto del primer segmento de comentario (COM) de un JPEG, o `null`. */
export function comentarioJpeg(bytes: Uint8Array): string | null {
  let i = 2;
  while (i + 3 < bytes.length && bytes[i] === 0xff) {
    const marcador = bytes[i + 1] ?? 0;
    const largo = ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0);
    if (marcador === 0xfe) return new TextDecoder().decode(bytes.subarray(i + 4, i + 2 + largo));
    if (marcador === 0xda || marcador === 0xd9 || largo < 2) return null;
    i += 2 + largo;
  }
  return null;
}

function desdeBase64(texto: string): Uint8Array {
  const binario = atob(texto);
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

const PLATO_SIMULADO = {
  hay_comida: true,
  alimentos: [
    { nombre: "milanesa de carne", gramos: 180, kcal: 390, proteinas: 28, carbohidratos: 20, grasas: 21, confianza: 0.8 },
    { nombre: "puré de calabaza", gramos: 150, kcal: 60, proteinas: 1.5, carbohidratos: 12, grasas: 0.5, confianza: 0.6 },
  ],
  ocultos_probables: ["aceite_manteca"],
};
const CAUSAS: Record<string, boolean> = { TIMEOUT: true, LIMITE: true, SERVIDOR: true, RED: true };

async function pedirSimulado(pedido: PedidoVision): Promise<RespuestaVision> {
  const escenario = (comentarioJpeg(desdeBase64(pedido.imagenBase64)) ?? "").replace(/^simulado:/, "");
  const responder = (cuerpo: unknown): RespuestaVision => ({
    texto: typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
    tokensEntrada: 1000,
    tokensSalida: 300,
  });
  const falla = /^falla:(\d+):([A-Z]+)$/.exec(escenario);
  if (falla) {
    const hasta = Number(falla[1]);
    const causa = falla[2] ?? "SERVIDOR";
    if (pedido.intento <= hasta) {
      throw new ErrorVision(causa in CAUSAS ? (causa as "TIMEOUT" | "LIMITE" | "SERVIDOR" | "RED") : "SERVIDOR", true);
    }
    return responder(PLATO_SIMULADO);
  }
  switch (escenario) {
    case "sin_comida":
      return responder({ hay_comida: false, alimentos: [], ocultos_probables: [] });
    case "json_invalido":
      return responder({ hay_comida: true, alimentos: [{ nombre: "milanesa" }], ocultos_probables: [] });
    case "json_invalido_una_vez":
      return responder(pedido.correccion ? PLATO_SIMULADO : "Veo una milanesa con puré.");
    case "rechazo":
      throw new ErrorVision("RECHAZO", false);
    default:
      return responder(PLATO_SIMULADO);
  }
}

// -----------------------------------------------------------------------------

export function crearProveedor(config: ConfiguracionVision, fetchVision: FetchVision = (u, i) => fetch(u, i)): ProveedorVision {
  const pedir = {
    anthropic: (p: PedidoVision) => pedirAnthropic(config, fetchVision, p),
    google: (p: PedidoVision) => pedirGoogle(config, fetchVision, p),
    openai: (p: PedidoVision) => pedirOpenAi(config, fetchVision, p),
    simulado: (p: PedidoVision) => pedirSimulado(p),
  }[config.proveedor];
  return { nombre: config.proveedor, modelo: config.modelo, pedir };
}
