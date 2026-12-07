import {
  nivelActividadSchema,
  sexoSchema,
  type FechaISO,
  type MetaEditada,
  type MetaGuardada,
  type Objetivo,
  type ParametrosDeMeta,
  type Sexo,
  type TipoDia,
} from "@app/shared";
import { z } from "zod";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { supabase } from "@/lib/supabase";
import { hayRed } from "@/offline/red";

/**
 * Metas nutricionales en la app (C-22, design D4 y D7). El cálculo vive en @app/shared; la base
 * valida y guarda la configuración del día con la RPC guardar_metas_nutricionales.
 */

export type OrigenMetaApp = "calculada" | "manual" | "profesional";

export interface MetaDeLaApp extends MetaGuardada {
  objetivo: Objetivo;
  origen: OrigenMetaApp;
  /** Datos con los que se calculó (peso, actividad…); null si no hay o tienen otra forma. */
  parametros: ParametrosDeMeta | null;
}

const parametrosSchema = z.object({
  version: z.literal(1),
  sexo: sexoSchema,
  edad: z.number(),
  pesoKg: z.number(),
  alturaCm: z.number(),
  nivelActividad: nivelActividadSchema,
});

export interface FilaMeta {
  vigente_desde: string;
  tipo_dia: TipoDia;
  kcal: number;
  proteinas_g: number;
  carbohidratos_g: number;
  grasas_g: number;
  agua_ml: number | null;
  objetivo: Objetivo;
  origen: OrigenMetaApp;
  parametros: unknown;
}

export function metasDesdeServidor(filas: readonly FilaMeta[]): MetaDeLaApp[] {
  return filas.map((f) => {
    const parametros = parametrosSchema.safeParse(f.parametros);
    return {
      vigenteDesde: f.vigente_desde,
      tipoDia: f.tipo_dia,
      kcal: f.kcal,
      proteinasG: f.proteinas_g,
      carbohidratosG: f.carbohidratos_g,
      grasasG: f.grasas_g,
      aguaMl: f.agua_ml,
      objetivo: f.objetivo,
      origen: f.origen,
      parametros: parametros.success ? parametros.data : null,
    };
  });
}

/** Día de entreno (D7): un entrenamiento terminado que empezó ese día en la zona del teléfono. */
export function huboEntrenoEl(entrenamientos: readonly { inicio: string }[], fecha: FechaISO): boolean {
  return entrenamientos.some((e) => hoyIso(new Date(e.inicio)) === fecha);
}

/** Filas del último día con metas vigente hasta la fecha: lo que "Tus metas" muestra para editar. */
export function configuracionVigente<M extends MetaGuardada>(metas: readonly M[], fecha: FechaISO): M[] {
  let dia: string | null = null;
  for (const m of metas) if (m.vigenteDesde <= fecha && (dia === null || m.vigenteDesde > dia)) dia = m.vigenteDesde;
  return dia === null ? [] : metas.filter((m) => m.vigenteDesde === dia);
}

// Alias (no interface) para que sea asignable al Json de la RPC.
export type ConfiguracionMetas = {
  objetivo: Objetivo;
  origen: "calculada" | "manual";
  parametros: ParametrosDeMeta | null;
  metas: (MetaEditada & { tipoDia: TipoDia })[];
};

/** Arma lo que se manda a la base (D3-A): una meta para todos los días, o el par entreno/descanso. */
export function armarConfiguracion(d: {
  objetivo: Objetivo;
  editada: boolean;
  parametros: ParametrosDeMeta | null;
  distintas: boolean;
  todos: MetaEditada;
  entreno: MetaEditada;
  descanso: MetaEditada;
}): ConfiguracionMetas {
  return {
    objetivo: d.objetivo,
    origen: d.editada ? "manual" : "calculada",
    parametros: d.parametros,
    metas: d.distintas
      ? [
          { tipoDia: "entreno", ...d.entreno },
          { tipoDia: "descanso", ...d.descanso },
        ]
      : [{ tipoDia: "todos", ...d.todos }],
  };
}

const ERRORES = [
  "OBJETIVO_NO_PERMITIDO_MENOR",
  "FALTA_FECHA_NACIMIENTO",
  "SIN_ACCESO_NUTRICION",
  "FECHA_INVALIDA",
  "DATOS_INVALIDOS",
  "SIN_CONEXION",
] as const;
type ErrorConocido = (typeof ERRORES)[number];
const esConocido = (v: string): v is ErrorConocido => (ERRORES as readonly string[]).includes(v);

export function mensajeDeMetas(codigo: string): string {
  return esConocido(codigo) ? t(`erroresMetas.${codigo}`) : t("erroresMetas.generico");
}

export async function traerMetas(gimnasioId: string, usuarioId: string): Promise<MetaDeLaApp[]> {
  const { data, error } = await supabase
    .from("meta_nutricional")
    .select("vigente_desde, tipo_dia, kcal, proteinas_g, carbohidratos_g, grasas_g, agua_ml, objetivo, origen, parametros")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .order("vigente_desde");
  if (error) throw new Error(error.message);
  return metasDesdeServidor(data ?? []);
}

export interface PerfilParaMetas {
  sexo: Sexo | null;
  fechaNacimiento: FechaISO | null;
  alturaCm: number | null;
}

export async function traerPerfilParaMetas(gimnasioId: string, usuarioId: string): Promise<PerfilParaMetas> {
  const { data, error } = await supabase
    .from("perfil_cadena")
    .select("sexo, fecha_nacimiento, altura_cm")
    .eq("gimnasio_id", gimnasioId)
    .eq("usuario_id", usuarioId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return { sexo: data?.sexo ?? null, fechaNacimiento: data?.fecha_nacimiento ?? null, alturaCm: data?.altura_cm ?? null };
}

export type ResultadoGuardarMetas = { ok: true } | { ok: false; codigo: string; mensaje: string };

/** Guarda la configuración del día (D4); sin conexión avisa y no pierde nada (D8). */
export async function guardarMetas(
  gimnasioId: string,
  fecha: FechaISO,
  config: ConfiguracionMetas,
  perfil: Partial<PerfilParaMetas>,
): Promise<ResultadoGuardarMetas> {
  const fallo = (codigo: string): ResultadoGuardarMetas => ({ ok: false, codigo, mensaje: mensajeDeMetas(codigo) });
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  const { error } = await supabase.rpc("guardar_metas_nutricionales", {
    p_gimnasio: gimnasioId,
    p_fecha_local: fecha,
    p_config: config,
    p_perfil: perfil,
  });
  if (!error) return { ok: true };
  if (!(await hayRed())) return fallo("SIN_CONEXION");
  return fallo(error.message);
}
