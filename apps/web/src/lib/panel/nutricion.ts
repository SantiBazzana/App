import {
  dietaParaEditarSchema,
  dietaSchema,
  fichaNutricionSchema,
  itemsParaGuardar,
  metaEditadaSchema,
  objetivoSchema,
  socioDeNutricionSchema,
  type DietaParaEditar,
  type FichaNutricion,
  type SocioDeNutricion,
} from "@app/shared";
import { z } from "zod";
import { error, sinError, type Supabase } from "@/lib/invitaciones/nucleo";

/**
 * Sección Nutrición del panel (C-55). Todo pasa por las funciones de la base, que solo responden a la
 * persona que el socio eligió: acá no se lee ninguna tabla de datos del socio.
 */

export const DIAS_DEL_DIARIO = [7, 30, 90] as const;

const UUID = z.guid();

export async function listarSocios(supabase: Supabase, gimnasioId: string): Promise<SocioDeNutricion[]> {
  return z.array(socioDeNutricionSchema).parse(sinError(await supabase.rpc("mis_socios_nutricion", { p_gimnasio: gimnasioId })));
}

export type EstadoDeDieta = "borrador" | "publicada" | "sin";

export function estadoDeDieta(s: Pick<SocioDeNutricion, "tiene_borrador" | "publicada_en">): EstadoDeDieta {
  if (s.tiene_borrador) return "borrador";
  return s.publicada_en ? "publicada" : "sin";
}

export function resumenDeNutricion(socios: readonly SocioDeNutricion[]) {
  return {
    socios: socios.length,
    sinDieta: socios.filter((s) => !s.publicada_en).length,
    borradores: socios.filter((s) => s.tiene_borrador).length,
  };
}

/** Un socio inexistente, ajeno o mal escrito responden igual: `NO_DISPONIBLE`. */
export async function fichaDeNutricion(supabase: Supabase, gimnasioId: string, socioId: string, dias: number = 7): Promise<FichaNutricion> {
  if (!UUID.safeParse(socioId).success) return { resultado: "NO_DISPONIBLE" };
  const periodo = (DIAS_DEL_DIARIO as readonly number[]).includes(dias) ? dias : 7;
  return fichaNutricionSchema.parse(
    sinError(await supabase.rpc("ficha_socio_nutricion", { p_gimnasio: gimnasioId, p_socio: socioId, p_dias: periodo })),
  );
}

/** C-55b: «bajar grasa» de un menor; la base exige ser su nutricionista y avisa solo si cambia. */
export async function habilitarDeficit(supabase: Supabase, gimnasioId: string, socioId: string, habilitado: boolean): Promise<void> {
  sinError(
    await supabase.rpc("habilitar_deficit_menor_nutricionista", { p_gimnasio: gimnasioId, p_socio: UUID.parse(socioId), p_habilitado: habilitado }),
  );
}

export async function dietaParaEditar(supabase: Supabase, gimnasioId: string, socioId: string): Promise<DietaParaEditar> {
  return dietaParaEditarSchema.parse(
    sinError(await supabase.rpc("dieta_para_editar", { p_gimnasio: gimnasioId, p_socio: UUID.parse(socioId) })),
  );
}

/** Devuelve la versión nueva del borrador. */
export async function guardarDieta(supabase: Supabase, gimnasioId: string, socioId: string, dieta: unknown, version: number): Promise<number> {
  const d = dietaSchema.safeParse(dieta);
  if (!d.success) throw error("DATOS_INVALIDOS");
  return sinError(
    await supabase.rpc("guardar_dieta", {
      p_gimnasio: gimnasioId,
      p_socio: UUID.parse(socioId),
      p_dieta: { nombre: d.data.nombre, indicaciones: d.data.indicaciones, items: itemsParaGuardar(d.data.items) },
      p_version: version,
    }),
  );
}

export async function publicarDieta(supabase: Supabase, gimnasioId: string, socioId: string, version: number): Promise<void> {
  sinError(await supabase.rpc("publicar_dieta", { p_gimnasio: gimnasioId, p_socio: UUID.parse(socioId), p_version: version }));
}

export async function quitarDieta(supabase: Supabase, gimnasioId: string, socioId: string): Promise<void> {
  sinError(await supabase.rpc("quitar_dieta", { p_gimnasio: gimnasioId, p_socio: UUID.parse(socioId) }));
}

const metasDelPanel = z.object({
  objetivo: objetivoSchema,
  metas: z
    .array(metaEditadaSchema.extend({ tipoDia: z.enum(["todos", "entreno", "descanso"]) }))
    .refine((m) => {
      const tipos = m.map((x) => x.tipoDia).sort().join();
      return tipos === "todos" || tipos === "descanso,entreno";
    }),
});

export async function guardarMetas(supabase: Supabase, gimnasioId: string, socioId: string, config: unknown): Promise<void> {
  const c = metasDelPanel.safeParse(config);
  if (!c.success) throw error("DATOS_INVALIDOS");
  sinError(await supabase.rpc("guardar_meta_nutricionista", { p_gimnasio: gimnasioId, p_socio: UUID.parse(socioId), p_config: c.data }));
}

const alimento = z.object({
  id: z.guid(),
  nombre: z.string(),
  marca: z.string().nullable(),
  ambito: z.string(),
  kcal_100g: z.number(),
  proteinas_100g: z.number(),
  carbohidratos_100g: z.number(),
  grasas_100g: z.number(),
  porciones: z.array(z.object({ id: z.guid(), nombre: z.string(), gramos: z.number() })),
});
export type AlimentoDeDieta = z.infer<typeof alimento>;

/** Solo el catálogo de la plataforma: en una dieta no entran alimentos personales. */
export async function buscarAlimentos(supabase: Supabase, gimnasioId: string, texto: string): Promise<AlimentoDeDieta[]> {
  if (texto.trim().length < 2) return [];
  const filas = sinError(await supabase.rpc("buscar_alimentos", { p_gimnasio: gimnasioId, p_texto: texto.trim().slice(0, 60) }));
  return z.array(alimento).parse(filas).filter((a) => a.ambito === "global");
}
