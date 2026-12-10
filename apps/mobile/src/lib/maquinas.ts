import { equipamientoSchema, musculoSchema, tipoEjercicioSchema, tipoSerieSchema, type TipoEjercicio, type UnidadPeso } from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import { formatearAnterior } from "./sesion";
import { supabase } from "./supabase";

/**
 * Escaneo de una máquina (C-38, design D6 y D8). El QR trae la URL `/m/<código>` del sitio o el código
 * solo; también se puede escribir a mano. La base resuelve todo en `escanear_maquina`.
 */

// 12 caracteres de un alfabeto sin ambiguos (sin 0/O ni 1/I), como el que genera la base.
const FORMATO = /^[A-HJ-NP-Z2-9]{12}$/;

/** Mayúsculas, sin espacios ni guiones; null si no tiene el formato de un código de máquina. */
export function normalizarCodigoMaquina(texto: string): string | null {
  const limpio = texto.toUpperCase().replace(/[\s-]/g, "");
  return FORMATO.test(limpio) ? limpio : null;
}

/** Lo que leyó la cámara: la URL `.../m/<código>` o el código solo. */
export function codigoDeMaquinaDesdeQr(datos: string): string | null {
  const enlace = /\/m\/([^/?#\s]+)/i.exec(datos);
  return normalizarCodigoMaquina(enlace ? decodeURIComponent(enlace[1] ?? "") : datos);
}

const serieSchema = z.object({
  tipo_serie: tipoSerieSchema,
  peso_kg: z.number().nullable(),
  reps: z.number().nullable(),
  duracion_s: z.number().nullable(),
  distancia_m: z.number().nullable(),
});

const escaneoSchema = z.object({
  maquina: z.object({ id: z.string(), nombre: z.string(), ubicacion: z.string().nullable(), foto_path: z.string().nullable() }),
  sede: z.object({ id: z.string(), nombre: z.string() }),
  ejercicios: z.array(
    z.object({
      id: z.string(),
      nombre: z.string(),
      tipo: tipoEjercicioSchema,
      equipamiento: equipamientoSchema,
      musculo: musculoSchema,
      ultimo: z.object({ fecha: z.string(), series: z.array(serieSchema).nullable() }).nullable(),
    }),
  ),
});

export type Escaneo = z.infer<typeof escaneoSchema>;
export type EjercicioDeMaquina = Escaneo["ejercicios"][number];
export type UltimoRegistro = NonNullable<EjercicioDeMaquina["ultimo"]>;

export type ErrorEscaneo = "MAQUINA_INEXISTENTE" | "MODULO_NO_HABILITADO" | "SIN_CONEXION" | "DESCONOCIDO";

export class ErrorDeEscaneo extends Error {
  constructor(readonly codigo: ErrorEscaneo) {
    super(codigo);
  }
}

const RED = /network request failed|failed to fetch|networkerror|load failed|fetch failed/i;

export function codigoDeErrorEscaneo(error: unknown): ErrorEscaneo {
  if (error instanceof ErrorDeEscaneo) return error.codigo;
  const message = typeof error === "object" && error !== null && "message" in error && typeof error.message === "string" ? error.message : "";
  if (message === "MAQUINA_INEXISTENTE" || message === "MODULO_NO_HABILITADO") return message;
  if (RED.test(message)) return "SIN_CONEXION";
  return "DESCONOCIDO";
}

/** Llama a `escanear_maquina`. Lanza `ErrorDeEscaneo`; un código mal formado es MAQUINA_INEXISTENTE. */
export async function escanearMaquina(codigo: string): Promise<Escaneo> {
  const limpio = normalizarCodigoMaquina(codigo);
  if (!limpio) throw new ErrorDeEscaneo("MAQUINA_INEXISTENTE");
  let r: Awaited<ReturnType<typeof pedir>>;
  try {
    r = await pedir(limpio);
  } catch (e) {
    throw new ErrorDeEscaneo(codigoDeErrorEscaneo(e));
  }
  if (r.error) throw new ErrorDeEscaneo(codigoDeErrorEscaneo(r.error));
  const leido = escaneoSchema.safeParse(r.data);
  if (!leido.success) throw new ErrorDeEscaneo("DESCONOCIDO");
  return leido.data;
}

const pedir = (codigo: string) => supabase.rpc("escanear_maquina", { p_codigo: codigo });

export const urlDeFotoDeMaquina = (ruta: string | null) => (ruta ? supabase.storage.from("maquinas").getPublicUrl(ruta).data.publicUrl : null);

const DIA_MES = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });

/** "8 dic", en la zona horaria del teléfono. */
export function diaYMes(iso: string): string {
  return DIA_MES.format(new Date(iso)).replace(/\./g, "");
}

/**
 * "Última vez: 8 dic · 80 kg × 8, 80 kg × 7" o "Todavía no lo registraste" (spec "Ejercicios y último
 * registro"). Cada serie con el mismo formato que "Anterior" en la sesión (`formatearAnterior`).
 */
export function textoUltimaVez(ultimo: UltimoRegistro | null, tipo: TipoEjercicio, unidad: UnidadPeso): string {
  const series = ultimo?.series ?? [];
  if (!ultimo || series.length === 0) return t("maquina.nuncaRegistrado");
  const texto = series
    .map((s, i) =>
      formatearAnterior(
        { numero: i + 1, tipoSerie: s.tipo_serie, pesoKg: s.peso_kg, reps: s.reps, duracionS: s.duracion_s, distanciaM: s.distancia_m, rpe: null, rir: null },
        tipo,
        unidad,
      ),
    )
    .join(", ");
  return t("maquina.ultimaVez", { fecha: diaYMes(ultimo.fecha), series: texto });
}
