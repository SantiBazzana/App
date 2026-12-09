import { z } from "zod";
import { normalizarTexto } from "../alimentos/importacion";
import {
  CAMPOS_POR_TIPO_EJERCICIO,
  EQUIPAMIENTOS,
  equipamientoSchema,
  MUSCULOS,
  musculoSchema,
  TIPOS_EJERCICIO,
  tipoEjercicioSchema,
  type TipoEjercicio,
} from "../dominio/enums";
import { MAX_TEXTO_EJERCICIO, revisarSecundarios } from "../validacion/ejercicio";

/**
 * Biblioteca global de ejercicios y plantillas generales que entran por el importador
 * (C-10, design D2). La base vuelve a validar al cargar; esto es lo que se revisa antes.
 */

/** RN-EJ-01 */
export const MINIMO_EJERCICIOS_BIBLIOTECA = 300;

/** Mismo formato que la restricción `ejercicio_clave_valida` y `rutina_clave_valida` de la base. */
export const claveBibliotecaSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

const textoObligatorio = z.string().trim().min(1).max(MAX_TEXTO_EJERCICIO);

export const ejercicioGlobalSchema = z
  .strictObject({
    clave: claveBibliotecaSchema,
    nombre: z.string().trim().min(1).max(80),
    equipamiento: equipamientoSchema,
    musculoPrimario: musculoSchema,
    musculosSecundarios: z.array(musculoSchema),
    tipo: tipoEjercicioSchema,
    instrucciones: textoObligatorio,
    erroresComunes: textoObligatorio,
  })
  .superRefine(revisarSecundarios);

export type EjercicioGlobal = z.infer<typeof ejercicioGlobalSchema>;

const entero = (min: number, max: number) => z.number().int().min(min).max(max);

/** Mismas restricciones que `ejercicio_de_rutina` (C-12). */
export const ejercicioDePlantillaSchema = z
  .strictObject({
    clave: claveBibliotecaSchema,
    orden: entero(0, 1000),
    grupoSuperserie: entero(1, 50).optional(),
    seriesObjetivo: entero(1, 20).optional(),
    pesoObjetivoKg: z.number().min(0).max(1000).optional(),
    repsObjetivo: entero(1, 999).optional(),
    repsMin: entero(1, 999).optional(),
    repsMax: entero(1, 999).optional(),
    duracionObjetivoS: entero(1, 86400).optional(),
    distanciaObjetivoM: z.number().min(1).max(1_000_000).optional(),
    descansoS: entero(0, 3600).optional(),
    notas: z.string().trim().min(1).max(500).optional(),
  })
  .superRefine((e, ctx) => {
    if (e.repsObjetivo !== undefined && (e.repsMin !== undefined || e.repsMax !== undefined)) {
      ctx.addIssue({ code: "custom", path: ["repsObjetivo"], message: "Repeticiones fijas o un rango, no las dos." });
    }
    if ((e.repsMin === undefined) !== (e.repsMax === undefined)) {
      ctx.addIssue({ code: "custom", path: ["repsMin"], message: "El rango de repeticiones necesita mínimo y máximo." });
    }
    if (e.repsMin !== undefined && e.repsMax !== undefined && e.repsMin > e.repsMax) {
      ctx.addIssue({ code: "custom", path: ["repsMin"], message: "El mínimo de repeticiones supera al máximo." });
    }
  });

export type EjercicioDePlantilla = z.infer<typeof ejercicioDePlantillaSchema>;

export const plantillaGeneralSchema = z.strictObject({
  clave: claveBibliotecaSchema,
  nombre: z.string().trim().min(1).max(80),
  notas: z.string().trim().min(1).max(2000).optional(),
  orden: entero(0, 1000),
  ejercicios: z.array(ejercicioDePlantillaSchema).min(1),
});

export type PlantillaGeneral = z.infer<typeof plantillaGeneralSchema>;

export type CodigoProblemaBiblioteca =
  | "POCOS_EJERCICIOS"
  | "EJERCICIO_INVALIDO"
  | "CLAVE_REPETIDA"
  | "NOMBRE_REPETIDO"
  | "FALTA_MUSCULO"
  | "FALTA_EQUIPAMIENTO"
  | "FALTA_TIPO"
  | "PLANTILLA_INVALIDA"
  | "PLANTILLA_REPETIDA"
  | "EJERCICIO_DE_PLANTILLA_INEXISTENTE"
  | "OBJETIVO_DISTINTO_AL_TIPO";

export interface ProblemaBiblioteca {
  codigo: CodigoProblemaBiblioteca;
  /** Clave del ejercicio o de la plantilla, o el valor que falta (músculo, equipamiento, tipo). */
  clave?: string;
  detalle?: string;
}

/**
 * Un ejercicio de plantilla tiene al menos un objetivo de su tipo (repeticiones, duración o
 * distancia) y ninguno que su tipo no registra (RN-EJ-03).
 */
function objetivosDelTipo(e: EjercicioDePlantilla, tipo: TipoEjercicio): boolean {
  const campos: readonly string[] = CAMPOS_POR_TIPO_EJERCICIO[tipo];
  const usados = {
    reps: e.repsObjetivo !== undefined || e.repsMin !== undefined,
    duracionS: e.duracionObjetivoS !== undefined,
    distanciaM: e.distanciaObjetivoM !== undefined,
    pesoKg: e.pesoObjetivoKg !== undefined,
  };
  const ajeno = Object.entries(usados).some(([campo, usado]) => usado && !campos.includes(campo));
  const principal = usados.reps || usados.duracionS || usados.distanciaM;
  return principal && !ajeno;
}

function mensaje(error: z.ZodError): string {
  return error.issues.map((i) => `${i.path.join(".") || "(raíz)"}: ${i.message}`).join("; ");
}

/** Revisa toda la biblioteca. Una lista vacía significa que se puede cargar (design D2). */
export function revisarBiblioteca(ejercicios: readonly unknown[], plantillas: readonly unknown[]): ProblemaBiblioteca[] {
  const problemas: ProblemaBiblioteca[] = [];
  if (ejercicios.length < MINIMO_EJERCICIOS_BIBLIOTECA) {
    problemas.push({ codigo: "POCOS_EJERCICIOS", detalle: `${ejercicios.length} de ${MINIMO_EJERCICIOS_BIBLIOTECA}` });
  }

  const porClave = new Map<string, EjercicioGlobal>();
  const porNombre = new Map<string, string>();
  for (const crudo of ejercicios) {
    const r = ejercicioGlobalSchema.safeParse(crudo);
    if (!r.success) {
      const clave = typeof crudo === "object" && crudo !== null && "clave" in crudo ? String(crudo.clave) : undefined;
      problemas.push({ codigo: "EJERCICIO_INVALIDO", clave, detalle: mensaje(r.error) });
      continue;
    }
    const e = r.data;
    if (porClave.has(e.clave)) {
      problemas.push({ codigo: "CLAVE_REPETIDA", clave: e.clave });
      continue;
    }
    porClave.set(e.clave, e);
    const nombre = normalizarTexto(e.nombre);
    const anterior = porNombre.get(nombre);
    if (anterior) problemas.push({ codigo: "NOMBRE_REPETIDO", clave: e.clave, detalle: anterior });
    else porNombre.set(nombre, e.clave);
  }

  const validos = [...porClave.values()];
  for (const musculo of MUSCULOS) {
    if (!validos.some((e) => e.musculoPrimario === musculo)) problemas.push({ codigo: "FALTA_MUSCULO", clave: musculo });
  }
  for (const equipamiento of EQUIPAMIENTOS) {
    if (!validos.some((e) => e.equipamiento === equipamiento)) problemas.push({ codigo: "FALTA_EQUIPAMIENTO", clave: equipamiento });
  }
  for (const tipo of TIPOS_EJERCICIO) {
    if (!validos.some((e) => e.tipo === tipo)) problemas.push({ codigo: "FALTA_TIPO", clave: tipo });
  }

  const clavesPlantilla = new Set<string>();
  for (const crudo of plantillas) {
    const r = plantillaGeneralSchema.safeParse(crudo);
    if (!r.success) {
      const clave = typeof crudo === "object" && crudo !== null && "clave" in crudo ? String(crudo.clave) : undefined;
      problemas.push({ codigo: "PLANTILLA_INVALIDA", clave, detalle: mensaje(r.error) });
      continue;
    }
    const p = r.data;
    if (clavesPlantilla.has(p.clave)) {
      problemas.push({ codigo: "PLANTILLA_REPETIDA", clave: p.clave });
      continue;
    }
    clavesPlantilla.add(p.clave);
    for (const e of p.ejercicios) {
      const ejercicio = porClave.get(e.clave);
      if (!ejercicio) problemas.push({ codigo: "EJERCICIO_DE_PLANTILLA_INEXISTENTE", clave: p.clave, detalle: e.clave });
      else if (!objetivosDelTipo(e, ejercicio.tipo)) {
        problemas.push({ codigo: "OBJETIVO_DISTINTO_AL_TIPO", clave: p.clave, detalle: e.clave });
      }
    }
  }
  return problemas;
}
