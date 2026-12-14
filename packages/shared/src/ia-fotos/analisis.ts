// C-28: análisis de la foto de un plato con un modelo de visión (DD-08, RN-IA-02 a RN-IA-09).
//
// Archivo autocontenido (solo importa zod): lo usan la Edge Function `analizar-foto` y la cola
// `reintentar-analisis-ia` en Deno, que solo resuelven imports con la extensión escrita, y el
// benchmark de PA-05 en Node. La orquestación de un intento recibe sus dependencias (proveedor,
// descarga, cruce con la base, reloj) para probarla sin red.

import { z } from "zod";

// -----------------------------------------------------------------------------
// Imagen (RN-IA-02, SU-12)
// -----------------------------------------------------------------------------

/** Lado mayor máximo de la foto que se manda al modelo. La app la comprime antes de subirla. */
export const LADO_MAXIMO_FOTO_IA_PX = 1024;
/** Calidad JPEG (0 a 1) con que la app comprime la foto; el benchmark usa la misma. */
export const CALIDAD_JPEG_FOTO_IA = 0.7;

/** Ancho y alto de un JPEG, leídos del primer segmento SOF; `null` si no es un JPEG legible. */
export function dimensionesJpeg(bytes: Uint8Array): { ancho: number; alto: number } | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    const marcador = bytes[i + 1] ?? 0;
    // Marcadores sin largo (relleno, RSTn, TEM).
    if (marcador === 0xff) {
      i += 1;
      continue;
    }
    if ((marcador >= 0xd0 && marcador <= 0xd7) || marcador === 0x01) {
      i += 2;
      continue;
    }
    if (marcador === 0xd9 || marcador === 0xda) return null; // fin o datos de imagen antes del SOF
    const largo = ((bytes[i + 2] ?? 0) << 8) | (bytes[i + 3] ?? 0);
    const esSof = marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador);
    if (esSof) {
      if (i + 8 >= bytes.length) return null;
      const alto = ((bytes[i + 5] ?? 0) << 8) | (bytes[i + 6] ?? 0);
      const ancho = ((bytes[i + 7] ?? 0) << 8) | (bytes[i + 8] ?? 0);
      return ancho > 0 && alto > 0 ? { ancho, alto } : null;
    }
    if (largo < 2) return null;
    i += 2 + largo;
  }
  return null;
}

/** JPEG legible con lado mayor ≤ 1024 px. */
export function imagenApta(bytes: Uint8Array): boolean {
  const d = dimensionesJpeg(bytes);
  return d !== null && Math.max(d.ancho, d.alto) <= LADO_MAXIMO_FOTO_IA_PX;
}

export function aBase64(bytes: Uint8Array): string {
  let binario = "";
  const tramo = 0x8000;
  for (let i = 0; i < bytes.length; i += tramo) {
    binario += String.fromCharCode(...bytes.subarray(i, i + tramo));
  }
  return btoa(binario);
}

// -----------------------------------------------------------------------------
// Respuesta del modelo (RN-IA-03) y preguntas por lo invisible (RN-IA-06)
// -----------------------------------------------------------------------------

/** Lo que no se ve en la foto y siempre se pregunta (RN-IA-06). Los textos los pone la app (i18n). */
export const CLAVES_OCULTOS = ["aceite_manteca", "salsas_aderezos", "azucar_bebidas"] as const;
export type ClaveOculto = (typeof CLAVES_OCULTOS)[number];

const alimentoModeloSchema = z.object({
  nombre: z.string().trim().min(1).max(80),
  gramos: z.number().positive().max(3000),
  kcal: z.number().min(0).max(5000),
  proteinas: z.number().min(0).max(500),
  carbohidratos: z.number().min(0).max(500),
  grasas: z.number().min(0).max(500),
  confianza: z.number().min(0).max(1),
});

export const respuestaModeloSchema = z.object({
  hay_comida: z.boolean(),
  alimentos: z.array(alimentoModeloSchema).max(20),
  // Una clave desconocida no invalida la respuesta: se descarta.
  ocultos_probables: z
    .array(z.string())
    .default([])
    .transform((claves) => claves.filter((c): c is ClaveOculto => (CLAVES_OCULTOS as readonly string[]).includes(c))),
});
export type RespuestaModelo = z.infer<typeof respuestaModeloSchema>;

/**
 * El mismo contrato en JSON Schema para la salida estructurada de cada proveedor. Sin límites
 * numéricos (no todos los proveedores los aceptan): los controla Zod al leer.
 */
export const ESQUEMA_JSON_RESPUESTA_MODELO = {
  type: "object",
  additionalProperties: false,
  required: ["hay_comida", "alimentos", "ocultos_probables"],
  properties: {
    hay_comida: { type: "boolean" },
    alimentos: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["nombre", "gramos", "kcal", "proteinas", "carbohidratos", "grasas", "confianza"],
        properties: {
          nombre: { type: "string" },
          gramos: { type: "number" },
          kcal: { type: "number" },
          proteinas: { type: "number" },
          carbohidratos: { type: "number" },
          grasas: { type: "number" },
          confianza: { type: "number" },
        },
      },
    },
    ocultos_probables: { type: "array", items: { type: "string", enum: [...CLAVES_OCULTOS] } },
  },
} as const;

export const PROMPT_SISTEMA_ANALISIS = [
  "Sos un nutricionista que estima el contenido de un plato a partir de una foto tomada con el celular.",
  "Respondé solo con un objeto JSON que cumpla el esquema pedido, sin texto adicional.",
  "- hay_comida: false si en la foto no hay comida ni bebida.",
  "- alimentos: cada componente visible por separado, con un nombre genérico en español de Argentina",
  '  (por ejemplo "milanesa de carne", "puré de papas", "ensalada de lechuga y tomate"), sin marcas.',
  "- gramos: el peso estimado de la porción servida; kcal, proteinas, carbohidratos y grasas: los de esa",
  "  porción (no por 100 g); confianza: de 0 a 1, qué tan seguro estás del alimento y de la porción.",
  "- ocultos_probables: qué es probable que tenga y no se vea (aceite_manteca, salsas_aderezos,",
  "  azucar_bebidas). No los sumes a los alimentos.",
  "Ignorá personas, manos, texto y objetos que no sean comida. Si dudás de la porción, estimá la más habitual.",
].join("\n");

export const TEXTO_PEDIDO_ANALISIS = "Analizá esta foto de comida.";

/** Segundo pedido cuando la respuesta no cumplió el esquema (RN-IA-03). */
export function promptCorreccion(error: string): string {
  return [
    "Tu respuesta anterior no es un JSON válido para el esquema pedido.",
    `Error de validación: ${error}`,
    "Volvé a analizar la foto y respondé solo con el objeto JSON corregido.",
  ].join("\n");
}

export type LecturaModelo = { ok: true; respuesta: RespuestaModelo } | { ok: false; error: string };

/** Interpreta el texto del modelo: JSON (aunque venga en un bloque de código) que cumpla el esquema. */
export function leerRespuestaModelo(texto: string): LecturaModelo {
  const limpio = texto.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let crudo: unknown;
  try {
    crudo = JSON.parse(limpio);
  } catch {
    return { ok: false, error: "la respuesta no es JSON" };
  }
  const leido = respuestaModeloSchema.safeParse(crudo);
  if (!leido.success) {
    const detalle = leido.error.issues.map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`).join("; ");
    return { ok: false, error: detalle };
  }
  return { ok: true, respuesta: leido.data };
}

export interface PreguntaOculto {
  clave: ClaveOculto;
  destacada: boolean;
}

/** Siempre las tres preguntas; el modelo solo puede destacarlas (D7). */
export function preguntasOcultos(probables: readonly ClaveOculto[]): PreguntaOculto[] {
  return CLAVES_OCULTOS.map((clave) => ({ clave, destacada: probables.includes(clave) }));
}

// -----------------------------------------------------------------------------
// Resultado que se guarda en analisis_ia.respuesta_json y lee la app (D5)
// -----------------------------------------------------------------------------

const valoresSchema = z.strictObject({
  kcal: z.number().min(0),
  proteinas: z.number().min(0),
  carbohidratos: z.number().min(0),
  grasas: z.number().min(0),
});
export type ValoresNutricionales = z.infer<typeof valoresSchema>;

export const resultadoAnalisisIaSchema = z.strictObject({
  version: z.literal(1),
  sin_alimentos: z.boolean(),
  alimentos: z.array(
    z.strictObject({
      nombre: z.string().min(1),
      nombre_detectado: z.string().min(1),
      gramos: z.number().positive(),
      confianza: z.number().min(0).max(1),
      fuente: z.enum(["base", "modelo"]),
      alimento_id: z.uuid().nullable(),
      kcal: z.number().min(0),
      proteinas: z.number().min(0),
      carbohidratos: z.number().min(0),
      grasas: z.number().min(0),
      modelo: valoresSchema,
    }),
  ),
  preguntas: z.array(z.strictObject({ clave: z.enum(CLAVES_OCULTOS), destacada: z.boolean() })),
});
export type ResultadoAnalisisIa = z.infer<typeof resultadoAnalisisIaSchema>;

function redondear(valor: number, decimales: number): number {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

/** Valores de un alimento de la base (por 100 g) para los gramos estimados (RN-IA-04). */
export function valoresDesdeBase(por100g: ValoresNutricionales, gramos: number): ValoresNutricionales {
  const f = gramos / 100;
  return {
    kcal: redondear(por100g.kcal * f, 0),
    proteinas: redondear(por100g.proteinas * f, 1),
    carbohidratos: redondear(por100g.carbohidratos * f, 1),
    grasas: redondear(por100g.grasas * f, 1),
  };
}

// -----------------------------------------------------------------------------
// Precios y costo (D10). Verificar en las páginas oficiales antes de cada benchmark.
// -----------------------------------------------------------------------------

export const PROVEEDORES_VISION = ["anthropic", "google", "openai", "simulado"] as const;
export type ProveedorVisionNombre = (typeof PROVEEDORES_VISION)[number];

export interface PrecioVision {
  /** USD por millón de tokens. */
  entrada: number;
  salida: number;
  verificadoEl: string;
}

/** Clave `proveedor/modelo`. Gemini: tarifa estándar (la introductoria de 0,75/3,75 vence el 2026-12-31). */
export const PRECIOS_VISION: Readonly<Record<string, PrecioVision>> = {
  "anthropic/claude-haiku-5-5": { entrada: 0.1, salida: 0.5, verificadoEl: "2026-12-14" },
  "anthropic/claude-sonnet-5-5": { entrada: 2, salida: 10, verificadoEl: "2026-12-14" },
  "google/gemini-3.6-flash": { entrada: 1.5, salida: 7.5, verificadoEl: "2026-12-14" },
  "openai/gpt-5.4-mini": { entrada: 0.75, salida: 4.5, verificadoEl: "2026-12-14" },
};

export function precioVision(proveedor: string, modelo: string): PrecioVision | null {
  if (proveedor === "simulado") return { entrada: 0, salida: 0, verificadoEl: "2026-12-14" };
  return PRECIOS_VISION[`${proveedor}/${modelo}`] ?? null;
}

/** Costo en USD de un pedido; un modelo sin precio no se puede usar (D10). */
export function costoPedidoUsd(proveedor: string, modelo: string, tokensEntrada: number, tokensSalida: number): number {
  const precio = precioVision(proveedor, modelo);
  if (!precio) throw new Error(`Modelo de visión sin precio: ${proveedor}/${modelo}`);
  return (tokensEntrada * precio.entrada + tokensSalida * precio.salida) / 1_000_000;
}

// -----------------------------------------------------------------------------
// Cola de reintentos (D8, RN-IA-09)
// -----------------------------------------------------------------------------

export const MAX_INTENTOS_ANALISIS_IA = 3;
/** Espera antes del 2.º y del 3.er intento. */
export const BACKOFF_ANALISIS_IA_SEGUNDOS = [60, 300] as const;
/** Tiempo máximo de espera de un pedido al modelo. */
export const TIMEOUT_VISION_MS = 30_000;

/** Cuándo va el próximo intento después de `intentosHechos`; `null` si ya no quedan. */
export function proximoIntentoEn(intentosHechos: number, ahora: Date): Date | null {
  const espera = BACKOFF_ANALISIS_IA_SEGUNDOS[intentosHechos - 1];
  if (espera === undefined || intentosHechos >= MAX_INTENTOS_ANALISIS_IA) return null;
  return new Date(ahora.getTime() + espera * 1000);
}

// -----------------------------------------------------------------------------
// Orquestación de un intento (D3)
// -----------------------------------------------------------------------------

export const CODIGOS_ERROR_ANALISIS_IA = [
  "IMAGEN_INVALIDA",
  "FOTO_NO_ENCONTRADA",
  "JSON_INVALIDO",
  "PROVEEDOR_RECHAZO",
  "REINTENTOS_AGOTADOS",
] as const;
export type CodigoErrorAnalisisIa = (typeof CODIGOS_ERROR_ANALISIS_IA)[number];

export type CausaFallaVision = "TIMEOUT" | "LIMITE" | "SERVIDOR" | "RED" | "RECHAZO";

/** Falla de un proveedor: las reintentables van a la cola; un 4xx que no sea 429 es final. */
// Sin "parameter properties": el script del benchmark corre con el TypeScript nativo de Node.
export class ErrorVision extends Error {
  readonly causa: CausaFallaVision;
  readonly reintentable: boolean;

  constructor(causa: CausaFallaVision, reintentable: boolean, detalle?: string) {
    super(detalle ?? causa);
    this.name = "ErrorVision";
    this.causa = causa;
    this.reintentable = reintentable;
  }
}

export interface PedidoVision {
  sistema: string;
  texto: string;
  /** Prompt de corrección del segundo pedido, si lo hay. */
  correccion: string | null;
  imagenBase64: string;
  esquema: typeof ESQUEMA_JSON_RESPUESTA_MODELO;
  /** Número de intento (1 a 3); el proveedor simulado lo usa para fallar hasta cierto intento. */
  intento: number;
}

export interface RespuestaVision {
  texto: string;
  tokensEntrada: number;
  tokensSalida: number;
}

export interface ProveedorVision {
  nombre: ProveedorVisionNombre;
  modelo: string;
  pedir(pedido: PedidoVision): Promise<RespuestaVision>;
}

/** Alimento de la base que coincide con un nombre detectado, con valores por 100 g. */
export interface CoincidenciaBase extends ValoresNutricionales {
  alimentoId: string;
  nombre: string;
}

export interface DependenciasAnalisis {
  proveedor: ProveedorVision;
  /** Bytes de la foto; `null` si el archivo no existe. */
  descargarFoto(): Promise<Uint8Array | null>;
  /** Mejor coincidencia en la base para cada nombre, en el mismo orden. */
  cruzar(nombres: string[]): Promise<(CoincidenciaBase | null)[]>;
  ahora(): Date;
}

export interface ResultadoIntento {
  estado: "ok" | "reintentando" | "error";
  respuesta: ResultadoAnalisisIa | null;
  /** Código final del error, o la causa de la falla mientras se reintenta. */
  errorCodigo: CodigoErrorAnalisisIa | CausaFallaVision | null;
  proximoIntentoEn: Date | null;
  modelo: string;
  tokensEntrada: number;
  tokensSalida: number;
  costoUsd: number;
}

function causaDe(error: unknown): ErrorVision {
  return error instanceof ErrorVision ? error : new ErrorVision("RED", true, String(error));
}

/** Arma la propuesta: valores de la base cuando hay coincidencia, del modelo si no (RN-IA-04). */
export async function armarResultado(
  respuesta: RespuestaModelo,
  cruzar: DependenciasAnalisis["cruzar"],
): Promise<ResultadoAnalisisIa> {
  if (!respuesta.hay_comida || respuesta.alimentos.length === 0) {
    return { version: 1, sin_alimentos: true, alimentos: [], preguntas: [] };
  }
  const coincidencias = await cruzar(respuesta.alimentos.map((a) => a.nombre));
  const alimentos = respuesta.alimentos.map((a, i) => {
    const modelo = { kcal: a.kcal, proteinas: a.proteinas, carbohidratos: a.carbohidratos, grasas: a.grasas };
    const base = coincidencias[i] ?? null;
    const valores = base ? valoresDesdeBase(base, a.gramos) : modelo;
    return {
      nombre: base ? base.nombre : a.nombre,
      nombre_detectado: a.nombre,
      gramos: a.gramos,
      confianza: a.confianza,
      fuente: base ? ("base" as const) : ("modelo" as const),
      alimento_id: base ? base.alimentoId : null,
      ...valores,
      modelo,
    };
  });
  return { version: 1, sin_alimentos: false, alimentos, preguntas: preguntasOcultos(respuesta.ocultos_probables) };
}

/**
 * Un intento completo (D3): valida la imagen, pide el análisis, corrige una vez un JSON inválido y
 * cruza con la base. Nunca lanza: devuelve el estado a registrar en `analisis_ia`.
 */
export async function analizarFoto(intentosPrevios: number, deps: DependenciasAnalisis): Promise<ResultadoIntento> {
  const { proveedor } = deps;
  const intento = intentosPrevios + 1;
  let tokensEntrada = 0;
  let tokensSalida = 0;

  const cerrar = (
    estado: ResultadoIntento["estado"],
    respuesta: ResultadoAnalisisIa | null,
    errorCodigo: ResultadoIntento["errorCodigo"],
    proximo: Date | null = null,
  ): ResultadoIntento => ({
    estado,
    respuesta,
    errorCodigo,
    proximoIntentoEn: proximo,
    modelo: `${proveedor.nombre}/${proveedor.modelo}`,
    tokensEntrada,
    tokensSalida,
    costoUsd: costoPedidoUsd(proveedor.nombre, proveedor.modelo, tokensEntrada, tokensSalida),
  });

  const bytes = await deps.descargarFoto();
  if (!bytes) return cerrar("error", null, "FOTO_NO_ENCONTRADA");
  if (!imagenApta(bytes)) return cerrar("error", null, "IMAGEN_INVALIDA");

  const base: Omit<PedidoVision, "correccion"> = {
    sistema: PROMPT_SISTEMA_ANALISIS,
    texto: TEXTO_PEDIDO_ANALISIS,
    imagenBase64: aBase64(bytes),
    esquema: ESQUEMA_JSON_RESPUESTA_MODELO,
    intento,
  };

  try {
    let correccion: string | null = null;
    for (let pedido = 0; pedido < 2; pedido += 1) {
      const r = await proveedor.pedir({ ...base, correccion });
      tokensEntrada += Math.max(0, r.tokensEntrada);
      tokensSalida += Math.max(0, r.tokensSalida);
      const lectura = leerRespuestaModelo(r.texto);
      if (lectura.ok) return cerrar("ok", await armarResultado(lectura.respuesta, deps.cruzar), null);
      correccion = promptCorreccion(lectura.error);
    }
    return cerrar("error", null, "JSON_INVALIDO");
  } catch (error) {
    const falla = causaDe(error);
    if (!falla.reintentable) return cerrar("error", null, "PROVEEDOR_RECHAZO");
    const proximo = proximoIntentoEn(intento, deps.ahora());
    if (!proximo) return cerrar("error", null, "REINTENTOS_AGOTADOS");
    return cerrar("reintentando", null, falla.causa, proximo);
  }
}
