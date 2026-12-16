// C-28 (D11): lógica del benchmark de modelos de visión (PA-05). El script
// `tools/benchmark-vision.ts` baja las fotos y llama a los proveedores; acá viven el manifiesto, la
// medición de una foto, las métricas, la elección del modelo y el informe, todo con tests.
// No lo importa ninguna Edge Function.

import { z } from "zod";
import { partirLineaCsv } from "../util/csv";
import {
  ESQUEMA_JSON_RESPUESTA_MODELO,
  ErrorVision,
  PROMPT_SISTEMA_ANALISIS,
  TEXTO_PEDIDO_ANALISIS,
  aBase64,
  costoPedidoUsd,
  imagenApta,
  leerRespuestaModelo,
  promptCorreccion,
  type ProveedorVision,
  type RespuestaModelo,
} from "./analisis";

// -----------------------------------------------------------------------------
// Manifiesto (docs/benchmark-vision/manifiesto.csv)
// -----------------------------------------------------------------------------

export const COLUMNAS_MANIFIESTO = [
  "archivo", "origen", "plato", "ingredientes", "kcal", "proteinas", "carbohidratos", "grasas", "sin_comida",
] as const;
export const ORIGENES_BENCHMARK = ["nutrition5k", "propio"] as const;
export type OrigenBenchmark = (typeof ORIGENES_BENCHMARK)[number];

const numeroOpcional = z
  .string()
  .trim()
  .transform((t, ctx) => {
    if (t === "") return null;
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "número inválido" });
      return z.NEVER;
    }
    return n;
  });

const ingredientesSchema = z
  .string()
  .trim()
  .transform((t, ctx) => {
    if (t === "") return [];
    const lista: { nombre: string; gramos: number }[] = [];
    for (const parte of t.split(";")) {
      const separador = parte.lastIndexOf(":");
      const nombre = parte.slice(0, separador).trim();
      const gramos = Number(parte.slice(separador + 1));
      if (separador < 1 || !nombre || !Number.isFinite(gramos) || gramos <= 0) {
        ctx.addIssue({ code: "custom", message: `ingrediente inválido: ${parte}` });
        return z.NEVER;
      }
      lista.push({ nombre, gramos });
    }
    return lista;
  });

const filaSchema = z
  .object({
    archivo: z.string().trim().min(1),
    origen: z.enum(ORIGENES_BENCHMARK),
    plato: z.string().trim().min(1),
    ingredientes: ingredientesSchema,
    kcal: numeroOpcional,
    proteinas: numeroOpcional,
    carbohidratos: numeroOpcional,
    grasas: numeroOpcional,
    sin_comida: z.enum(["si", "no"]),
  })
  .transform(({ sin_comida, ...resto }) => ({ ...resto, sinComida: sin_comida === "si" }));

export type FilaManifiesto = z.infer<typeof filaSchema>;
export interface ErrorManifiesto {
  linea: number;
  mensaje: string;
}

export function leerManifiesto(texto: string): { filas: FilaManifiesto[]; errores: ErrorManifiesto[] } {
  const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/);
  const encabezado = partirLineaCsv(lineas[0] ?? "", ",").map((c) => c.trim().toLowerCase());
  if (encabezado.join(",") !== COLUMNAS_MANIFIESTO.join(",")) {
    return { filas: [], errores: [{ linea: 1, mensaje: `el encabezado tiene que ser ${COLUMNAS_MANIFIESTO.join(",")}` }] };
  }
  const filas: FilaManifiesto[] = [];
  const errores: ErrorManifiesto[] = [];
  lineas.slice(1).forEach((linea, i) => {
    if (linea.trim() === "") return;
    const campos = partirLineaCsv(linea, ",");
    const crudo = Object.fromEntries(COLUMNAS_MANIFIESTO.map((c, j) => [c, campos[j] ?? ""]));
    const fila = filaSchema.safeParse(crudo);
    if (fila.success) filas.push(fila.data);
    else errores.push({ linea: i + 2, mensaje: fila.error.issues.map((e) => `${e.path.join(".")}: ${e.message}`).join("; ") });
  });
  return { filas, errores };
}

function campoCsv(valor: string): string {
  return /[",\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;
}

export function filaManifiestoCsv(fila: FilaManifiesto): string {
  const numero = (n: number | null) => (n === null ? "" : String(n));
  return [
    fila.archivo,
    fila.origen,
    fila.plato,
    fila.ingredientes.map((i) => `${i.nombre}:${i.gramos}`).join(";"),
    numero(fila.kcal),
    numero(fila.proteinas),
    numero(fila.carbohidratos),
    numero(fila.grasas),
    fila.sinComida ? "si" : "no",
  ].map(campoCsv).join(",");
}

// -----------------------------------------------------------------------------
// Nutrition5k (Google Research, CC BY 4.0)
// -----------------------------------------------------------------------------

export const CITA_NUTRITION5K =
  "Thames et al., «Nutrition5k: Towards Automatic Nutritional Understanding of Generic Food», CVPR 2021. " +
  "Dataset de Google Research bajo licencia CC BY 4.0 (https://github.com/google-research-datasets/Nutrition5k).";

export interface PlatoNutrition5k {
  dishId: string;
  kcal: number;
  masa: number;
  grasas: number;
  carbohidratos: number;
  proteinas: number;
  ingredientes: { nombre: string; gramos: number }[];
}

/**
 * Una línea de `dish_metadata_cafe*.csv` (sin encabezado): id, kcal, masa, grasas, carbohidratos,
 * proteínas y, por ingrediente, 7 columnas (id, nombre, gramos, kcal, grasas, carbohidratos, proteínas).
 */
export function leerPlatoNutrition5k(linea: string): PlatoNutrition5k | null {
  const c = partirLineaCsv(linea.trim(), ",");
  const [dishId, ...totales] = c.slice(0, 6);
  const numeros = totales.map(Number);
  if (!dishId?.startsWith("dish_") || numeros.length !== 5 || numeros.some((n) => !Number.isFinite(n))) return null;
  const [kcal = 0, masa = 0, grasas = 0, carbohidratos = 0, proteinas = 0] = numeros;
  const ingredientes: PlatoNutrition5k["ingredientes"] = [];
  for (let i = 6; i + 6 < c.length; i += 7) {
    const nombre = (c[i + 1] ?? "").trim();
    const gramos = Number(c[i + 2]);
    if (nombre && Number.isFinite(gramos) && gramos > 0) ingredientes.push({ nombre, gramos });
  }
  return { dishId, kcal, masa, grasas, carbohidratos, proteinas, ingredientes };
}

/**
 * Candidatos en orden de preferencia: platos de comida completa (≥ 150 kcal y ≥ 2 ingredientes),
 * repartidos en todo el dataset. El script baja en este orden y saltea los que no tienen foto
 * cenital hasta juntar `cantidad`; el orden no depende del orden de la planilla.
 */
export function elegirPlatosNutrition5k(platos: readonly PlatoNutrition5k[], cantidad: number): PlatoNutrition5k[] {
  const aptos = platos
    .filter((p) => p.kcal >= 150 && p.kcal <= 1500 && p.ingredientes.length >= 2)
    .sort((a, b) => a.dishId.localeCompare(b.dishId));
  if (aptos.length <= cantidad) return aptos;
  const paso = aptos.length / cantidad;
  return Array.from({ length: cantidad }, (_, i) => aptos[Math.floor(i * paso)]).filter((p): p is PlatoNutrition5k => !!p);
}

/** Todos los aptos, empezando por los elegidos: el script sigue con el resto si falta alguna foto. */
export function candidatosNutrition5k(platos: readonly PlatoNutrition5k[], cantidad: number): PlatoNutrition5k[] {
  const elegidos = elegirPlatosNutrition5k(platos, cantidad);
  const ids = new Set(elegidos.map((p) => p.dishId));
  const resto = elegirPlatosNutrition5k(platos, Number.MAX_SAFE_INTEGER).filter((p) => !ids.has(p.dishId));
  return [...elegidos, ...resto];
}

// -----------------------------------------------------------------------------
// Medición de una foto
// -----------------------------------------------------------------------------

export interface Medicion {
  archivo: string;
  /** "proveedor/modelo" */
  modelo: string;
  jsonPrimerPedido: boolean;
  /** JSON válido al primer pedido o tras la corrección. */
  jsonValido: boolean;
  hayComida: boolean | null;
  /** Suma de lo que estimó el modelo (sin cruzar con la base). */
  kcal: number | null;
  proteinas: number | null;
  latenciaMs: number;
  tokensEntrada: number;
  tokensSalida: number;
  costoUsd: number;
  error: string | null;
}

/** Igual que un intento de `analizarFoto` (dos pedidos como máximo), midiendo cada paso. */
export async function medirFoto(
  proveedor: ProveedorVision,
  bytes: Uint8Array,
  reloj: () => number,
  archivo = "",
): Promise<Medicion> {
  const medicion: Medicion = {
    archivo, modelo: `${proveedor.nombre}/${proveedor.modelo}`, jsonPrimerPedido: false, jsonValido: false,
    hayComida: null, kcal: null, proteinas: null, latenciaMs: 0, tokensEntrada: 0, tokensSalida: 0, costoUsd: 0, error: null,
  };
  if (!imagenApta(bytes)) return { ...medicion, error: "IMAGEN_INVALIDA" };

  const inicio = reloj();
  let respuesta: RespuestaModelo | null = null;
  try {
    let correccion: string | null = null;
    for (let pedido = 0; pedido < 2 && !respuesta; pedido += 1) {
      const r = await proveedor.pedir({
        sistema: PROMPT_SISTEMA_ANALISIS, texto: TEXTO_PEDIDO_ANALISIS, correccion, imagenBase64: aBase64(bytes),
        esquema: ESQUEMA_JSON_RESPUESTA_MODELO, intento: 1,
      });
      medicion.tokensEntrada += Math.max(0, r.tokensEntrada);
      medicion.tokensSalida += Math.max(0, r.tokensSalida);
      const lectura = leerRespuestaModelo(r.texto);
      if (lectura.ok) {
        respuesta = lectura.respuesta;
        medicion.jsonPrimerPedido = pedido === 0;
      } else {
        correccion = promptCorreccion(lectura.error);
      }
    }
    if (!respuesta) medicion.error = "JSON_INVALIDO";
  } catch (error) {
    medicion.error = error instanceof ErrorVision ? error.causa : "RED";
  }
  medicion.latenciaMs = reloj() - inicio;
  medicion.costoUsd = costoPedidoUsd(proveedor.nombre, proveedor.modelo, medicion.tokensEntrada, medicion.tokensSalida);
  if (respuesta) {
    medicion.jsonValido = true;
    medicion.hayComida = respuesta.hay_comida;
    medicion.kcal = respuesta.alimentos.reduce((s, a) => s + a.kcal, 0);
    medicion.proteinas = respuesta.alimentos.reduce((s, a) => s + a.proteinas, 0);
  }
  return medicion;
}

// -----------------------------------------------------------------------------
// Métricas, elección e informe
// -----------------------------------------------------------------------------

/** Percentil por rango más cercano; `null` sin valores. */
export function percentil(valores: readonly number[], p: number): number | null {
  if (valores.length === 0) return null;
  const orden = [...valores].sort((a, b) => a - b);
  return orden[Math.min(orden.length - 1, Math.max(0, Math.ceil((p / 100) * orden.length) - 1))] ?? null;
}

function media(valores: readonly number[]): number | null {
  return valores.length === 0 ? null : valores.reduce((s, v) => s + v, 0) / valores.length;
}

function errorPct(estimado: number, referencia: number): number {
  return (Math.abs(estimado - referencia) / referencia) * 100;
}

export interface MetricasOrigen {
  fotos: number;
  errorKcalMedio: number | null;
  errorKcalP90: number | null;
  errorProteinasMedio: number | null;
  jsonPrimerPedidoPct: number | null;
  jsonValidoPct: number | null;
  latenciaP50Ms: number | null;
  latenciaP95Ms: number | null;
  costoMedioUsd: number | null;
  tokensEntradaMedio: number | null;
  tokensSalidaMedio: number | null;
  /** Fotos sin comida en las que el modelo dijo que no había comida, sobre el total de esas fotos. */
  sinComidaDetectadas: string;
}

export interface MetricasModelo {
  modelo: string;
  total: MetricasOrigen;
  nutrition5k: MetricasOrigen;
  propio: MetricasOrigen;
}

function metricasDe(pares: readonly { fila: FilaManifiesto; m: Medicion }[]): MetricasOrigen {
  const conComida = pares.filter(({ fila, m }) => !fila.sinComida && fila.kcal !== null && fila.kcal > 0 && m.kcal !== null);
  const erroresKcal = conComida.map(({ fila, m }) => errorPct(m.kcal ?? 0, fila.kcal ?? 1));
  const erroresProteinas = pares
    .filter(({ fila, m }) => !fila.sinComida && fila.proteinas !== null && fila.proteinas > 0 && m.proteinas !== null)
    .map(({ fila, m }) => errorPct(m.proteinas ?? 0, fila.proteinas ?? 1));
  const pct = (n: number) => (pares.length === 0 ? null : (n / pares.length) * 100);
  const sinComida = pares.filter(({ fila }) => fila.sinComida);
  const mediciones = pares.map(({ m }) => m);
  return {
    fotos: pares.length,
    errorKcalMedio: media(erroresKcal),
    errorKcalP90: percentil(erroresKcal, 90),
    errorProteinasMedio: media(erroresProteinas),
    jsonPrimerPedidoPct: pct(mediciones.filter((m) => m.jsonPrimerPedido).length),
    jsonValidoPct: pct(mediciones.filter((m) => m.jsonValido).length),
    latenciaP50Ms: percentil(mediciones.map((m) => m.latenciaMs), 50),
    latenciaP95Ms: percentil(mediciones.map((m) => m.latenciaMs), 95),
    costoMedioUsd: media(mediciones.map((m) => m.costoUsd)),
    tokensEntradaMedio: media(mediciones.map((m) => m.tokensEntrada)),
    tokensSalidaMedio: media(mediciones.map((m) => m.tokensSalida)),
    sinComidaDetectadas: `${sinComida.filter(({ m }) => m.hayComida === false).length}/${sinComida.length}`,
  };
}

export function metricasModelo(modelo: string, filas: readonly FilaManifiesto[], mediciones: readonly Medicion[]): MetricasModelo {
  const porArchivo = new Map(filas.map((f) => [f.archivo, f]));
  const pares = mediciones.flatMap((m) => {
    const fila = porArchivo.get(m.archivo);
    return fila ? [{ fila, m }] : [];
  });
  return {
    modelo,
    total: metricasDe(pares),
    nutrition5k: metricasDe(pares.filter((p) => p.fila.origen === "nutrition5k")),
    propio: metricasDe(pares.filter((p) => p.fila.origen === "propio")),
  };
}

export const CRITERIO_BENCHMARK = { errorKcalMaximoPct: 20, jsonValidoMinimoPct: 98, factorPlatosPropios: 1.5 } as const;

/**
 * El más barato con error medio de kcal ≤ 20 % y ≥ 98 % de JSON válido; a igual costo, el de menor
 * latencia p95 (D11). `sumarPlatosPropios`: los platos argentinos dan más de 1,5 veces el error de
 * Nutrition5k y hay que sumar más antes de cerrar PA-05.
 */
export function elegirModelo(metricas: readonly MetricasModelo[]): { modelo: string; sumarPlatosPropios: boolean } | null {
  const [mejor] = metricas
    .filter((m) => m.total.errorKcalMedio !== null && m.total.errorKcalMedio <= CRITERIO_BENCHMARK.errorKcalMaximoPct
      && (m.total.jsonValidoPct ?? 0) >= CRITERIO_BENCHMARK.jsonValidoMinimoPct)
    .sort((a, b) => (a.total.costoMedioUsd ?? Infinity) - (b.total.costoMedioUsd ?? Infinity)
      || (a.total.latenciaP95Ms ?? Infinity) - (b.total.latenciaP95Ms ?? Infinity));
  if (!mejor) return null;
  const propio = mejor.propio.errorKcalMedio;
  const n5k = mejor.nutrition5k.errorKcalMedio;
  return {
    modelo: mejor.modelo,
    sumarPlatosPropios: propio !== null && n5k !== null && propio > CRITERIO_BENCHMARK.factorPlatosPropios * n5k,
  };
}

function cifra(n: number | null, decimales = 1): string {
  return n === null ? "—" : n.toFixed(decimales);
}

export function informeMarkdown(fecha: string, metricas: readonly MetricasModelo[]): string {
  const filas = metricas.flatMap((m) =>
    (["total", "nutrition5k", "propio"] as const).map((origen) => {
      const o = m[origen];
      return `| ${m.modelo} | ${origen} | ${o.fotos} | ${cifra(o.errorKcalMedio)} | ${cifra(o.errorKcalP90)} | ${cifra(o.errorProteinasMedio)} | ${cifra(o.jsonPrimerPedidoPct, 0)} | ${cifra(o.jsonValidoPct, 0)} | ${cifra(o.latenciaP50Ms, 0)} | ${cifra(o.latenciaP95Ms, 0)} | ${cifra(o.tokensEntradaMedio, 0)} / ${cifra(o.tokensSalidaMedio, 0)} | ${cifra(o.costoMedioUsd, 5)} | ${o.sinComidaDetectadas} |`;
    }),
  );
  const eleccion = elegirModelo(metricas);
  const [proveedor, ...modelo] = (eleccion?.modelo ?? "").split("/");
  // Sin platos argentinos medidos no se puede comparar su error: el informe no alcanza para cerrar PA-05.
  const parcial = metricas.some((m) => m.propio.errorKcalMedio === null);
  const recomendacion = eleccion
    ? [
        `Recomendación: \`VISION_PROVIDER=${proveedor}\` y \`VISION_MODEL=${modelo.join("/")}\` (el más barato que cumple el criterio).`,
        ...(parcial
          ? []
          : [
              eleccion.sumarPlatosPropios
                ? "⚠️ En los platos argentinos el error de kcal supera 1,5 veces el de Nutrition5k: sumar más platos propios antes de cerrar PA-05."
                : "El error en los platos argentinos está dentro de 1,5 veces el de Nutrition5k.",
            ]),
      ]
    : ["Ningún modelo cumple el criterio: PA-05 sigue abierta."];
  if (parcial) recomendacion.push("⚠️ Resultado parcial: faltan los platos argentinos. Sirve para descartar modelos, no para cerrar PA-05.");
  return [
    `# Benchmark de visión — ${fecha}`,
    "",
    `Criterio (C-28 D11): el más barato con error medio de kcal ≤ ${CRITERIO_BENCHMARK.errorKcalMaximoPct} % y ≥ ${CRITERIO_BENCHMARK.jsonValidoMinimoPct} % de JSON válido tras la corrección; a igual costo, menor latencia p95.`,
    "Las kcal son la suma de lo que estimó el modelo, sin cruzar con la base propia. Las fotos sin comida no entran en el error.",
    "",
    "| Modelo | Origen | Fotos | Error kcal medio (%) | Error kcal p90 (%) | Error proteínas (%) | JSON al 1.er pedido (%) | JSON válido (%) | Latencia p50 (ms) | Latencia p95 (ms) | Tokens entrada / salida | Costo por foto (USD) | Sin comida detectadas |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...filas,
    "",
    ...recomendacion,
    "",
    "## Dataset",
    "",
    `- ${CITA_NUTRITION5K}`,
    "- Platos argentinos pesados por el equipo (`origen = propio` en `manifiesto.csv`); kcal de referencia calculadas con la base propia.",
    "",
  ].join("\n");
}
