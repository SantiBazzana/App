import { borradorCodigoSchema, normalizarCodigoBarras, respuestaBuscarCodigoSchema, type BorradorCodigo, type OrigenCodigoBarras } from "@app/shared";
import { t } from "@/i18n/t";
import { type Resultado } from "@/lib/diario";
import { camposVacios, textoCampo, type CamposAlimento } from "@/lib/propios";
import { supabase } from "@/lib/supabase";
import { hayRed } from "@/offline/red";

/**
 * Escaneo de código de barras (C-45, design D2, D3 y D4). Primero la base (propios y globales, sin
 * costo); si no está, la Edge Function consulta Open Food Facts. Necesita conexión: no hay cola.
 */

export type ResultadoEscaneo =
  | { tipo: "encontrado"; alimentoId: string; origen: OrigenCodigoBarras }
  | { tipo: "borrador"; motivo: "incompleto" | "no_encontrado"; borrador: BorradorCodigo }
  /** Open Food Facts caído o lento: no se sabe si el producto existe. */
  | { tipo: "no_disponible" };

export type CodigoErrorEscaneo = "CODIGO_INVALIDO" | "SIN_CONEXION" | "DEMASIADAS_CONSULTAS" | "SIN_PERMISO" | "ERROR";

const CONOCIDOS: readonly CodigoErrorEscaneo[] = ["CODIGO_INVALIDO", "SIN_CONEXION", "DEMASIADAS_CONSULTAS", "SIN_PERMISO", "ERROR"];

export function mensajeDeEscaneo(codigo: string): string {
  return (CONOCIDOS as readonly string[]).includes(codigo) ? t(`codigoBarras.error.${codigo as CodigoErrorEscaneo}`) : t("codigoBarras.error.ERROR");
}

const fallo = (codigo: CodigoErrorEscaneo): Resultado<ResultadoEscaneo> => ({ ok: false, codigo, mensaje: mensajeDeEscaneo(codigo) });

async function codigoDeLaFuncion(error: unknown): Promise<string | null> {
  const contexto = (error as { context?: { json?: () => Promise<unknown> } } | null)?.context;
  try {
    const cuerpo = (await contexto?.json?.()) as { error?: { codigo?: unknown } } | undefined;
    return typeof cuerpo?.error?.codigo === "string" ? cuerpo.error.codigo : null;
  } catch {
    return null;
  }
}

const OTROS_BORRADOR = { marca: null, categoria: "otros", kcal100g: null, proteinas100g: null, carbohidratos100g: null, grasas100g: null, fibra100g: null, azucares100g: null, sodioMg100g: null, porcion: null } as const;

export async function buscarPorCodigo(gimnasioId: string, texto: string): Promise<Resultado<ResultadoEscaneo>> {
  const codigo = normalizarCodigoBarras(texto);
  if (!codigo) return fallo("CODIGO_INVALIDO");
  if (!(await hayRed())) return fallo("SIN_CONEXION");

  try {
    const propio = await supabase.rpc("buscar_por_codigo_barras", { p_gimnasio: gimnasioId, p_codigo: codigo });
    if (propio.error) return fallo(propio.error.message === "SIN_PERMISO" ? "SIN_PERMISO" : "ERROR");
    const fila = propio.data?.[0];
    if (fila) return { ok: true, dato: { tipo: "encontrado", alimentoId: fila.id, origen: fila.origen as OrigenCodigoBarras } };

    const { data, error } = await supabase.functions.invoke("buscar-codigo-barras", { body: { gimnasio_id: gimnasioId, codigo } });
    if (error) {
      const motivo = await codigoDeLaFuncion(error);
      if (motivo === "DEMASIADAS_CONSULTAS" || motivo === "SIN_PERMISO" || motivo === "CODIGO_INVALIDO") return fallo(motivo);
      return fallo((await hayRed()) ? "ERROR" : "SIN_CONEXION");
    }
    const respuesta = respuestaBuscarCodigoSchema.safeParse(data);
    if (!respuesta.success) return fallo("ERROR");
    switch (respuesta.data.estado) {
      case "encontrado":
        return { ok: true, dato: { tipo: "encontrado", alimentoId: respuesta.data.alimento_id, origen: respuesta.data.origen } };
      case "incompleto":
        return { ok: true, dato: { tipo: "borrador", motivo: "incompleto", borrador: respuesta.data.borrador } };
      case "no_encontrado":
        return { ok: true, dato: { tipo: "borrador", motivo: "no_encontrado", borrador: { codigo, nombre: null, ...OTROS_BORRADOR, faltan: [] } } };
      case "no_disponible":
        return { ok: true, dato: { tipo: "no_disponible" } };
    }
  } catch {
    return fallo((await hayRed()) ? "ERROR" : "SIN_CONEXION");
  }
}

// ---------------------------------------------------------------- crear alimento precargado

const aPorcion = (por100g: number | null, gramos: number): string => (por100g === null ? "" : textoCampo((por100g * gramos) / 100));

/** El formulario de «Crear alimento» con lo que trae el borrador: valores por porción, vacío lo que falta. */
export function borradorACampos(b: BorradorCodigo): CamposAlimento {
  const vacio = camposVacios();
  const gramos = b.porcion?.gramos ?? 100;
  return {
    ...vacio,
    nombre: b.nombre ?? "",
    marca: b.marca ?? "",
    porcionNombre: b.porcion?.nombre ?? vacio.porcionNombre,
    porcionGramos: textoCampo(gramos),
    kcal: aPorcion(b.kcal100g, gramos),
    proteinas: aPorcion(b.proteinas100g, gramos),
    carbohidratos: aPorcion(b.carbohidratos100g, gramos),
    grasas: aPorcion(b.grasas100g, gramos),
    fibra: aPorcion(b.fibra100g, gramos),
    azucares: aPorcion(b.azucares100g, gramos),
    sodio: aPorcion(b.sodioMg100g, gramos),
  };
}

/** El borrador viaja en un parámetro de la ruta (sin estado global): chico, y se lee validado. */
export const textoBorrador = (b: BorradorCodigo): string => JSON.stringify(b);

export function leerBorrador(texto: string | undefined): BorradorCodigo | null {
  if (!texto) return null;
  try {
    const r = borradorCodigoSchema.safeParse(JSON.parse(texto));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}
