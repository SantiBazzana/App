// C-33: acceso de un profesional invitado. El pedido lo valida la app y la base; las respuestas de las RPC
// las valida la web y la app. La lógica de qué ve cada rol vive en la base (D1): acá solo el contrato.
import { z } from "zod";
import { objetivoSchema, tipoDiaSchema } from "../dominio/enums.ts";
import { enlaceAbiertoSchema } from "../compartir/enlaces.ts";
import { ETIQUETAS_SECCION_PROFESIONAL, textosAcceso } from "./acceso.es-AR.ts";

export const SECCIONES_PROFESIONAL = ["comidas", "fotos", "peso", "entrenamientos", "medidas", "fotos_progreso"] as const;
export type SeccionProfesional = (typeof SECCIONES_PROFESIONAL)[number];
export const DIAS_DE_ACCESO = [30, 90, 180] as const;
export const DIAS_DE_INVITACION = 7;
export const MAX_PROFESIONALES = 3;
export const MAX_DIAS_DE_DIARIO = 366;

const fechaSchema = z.iso.date();
const seccionSchema = z.enum(SECCIONES_PROFESIONAL);
const guid = z.guid();
const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);

/** `hoy` es el día local del socio; un menor nunca comparte fotos de progreso (C-34). */
export function pedidoInvitacionSchema(hoy: string, esMenor: boolean) {
  return z
    .object({
      email: emailSchema,
      secciones: z.array(seccionSchema).min(1),
      historialDesde: fechaSchema,
      puedeEditarMetas: z.boolean(),
      dias: z.union(DIAS_DE_ACCESO.map((d) => z.literal(d))),
    })
    .refine((p) => !p.secciones.includes("fotos") || p.secciones.includes("comidas"), { path: ["secciones"] })
    .refine((p) => !(esMenor && p.secciones.includes("fotos_progreso")), { path: ["secciones"] })
    .refine((p) => p.historialDesde >= "2000-01-01" && p.historialDesde <= hoy, { path: ["historialDesde"] });
}
export type PedidoInvitacion = z.infer<ReturnType<typeof pedidoInvitacionSchema>>;

export type EstadoAcceso = "vigente" | "vencido" | "revocado";

export function estadoDeAcceso(a: { venceEn: string; revocadoEn: string | null }, ahora: Date): EstadoAcceso {
  if (a.revocadoEn) return "revocado";
  return Date.parse(a.venceEn) <= ahora.getTime() ? "vencido" : "vigente";
}

const lista = (partes: string[]) => (partes.length < 2 ? (partes[0] ?? "") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)}`);

/** Lo que se le muestra al socio antes de enviar y en el detalle: qué verá, qué podrá y desde cuándo. */
export function resumenDeAcceso(a: { secciones: readonly SeccionProfesional[]; puedeEditarMetas: boolean; historialDesde: string }) {
  const [anio, mes, dia] = a.historialDesde.split("-");
  return {
    ve: lista(SECCIONES_PROFESIONAL.filter((s) => a.secciones.includes(s)).map((s) => ETIQUETAS_SECCION_PROFESIONAL[s])),
    puede: a.puedeEditarMetas ? textosAcceso.editar_metas : textosAcceso.solo_mirar,
    historial: `${dia}/${mes}/${anio}`,
  };
}

export const urlDeInvitacion = (sitio: string, token: string) => `${sitio.replace(/\/+$/, "")}/profesional/invitacion/${token}`;

// ---------------------------------------------------------------- respuestas de la base

const numeroONada = z.number().nullable();

export const misProfesionalesSchema = z.object({
  invitaciones: z.array(
    z.object({
      id: guid,
      email: z.string(),
      secciones: z.array(seccionSchema),
      historialDesde: fechaSchema,
      puedeEditarMetas: z.boolean(),
      dias: z.number(),
      venceEn: z.string(),
      enviadaEn: z.string().nullable(),
      vencida: z.boolean(),
    }),
  ),
  accesos: z.array(
    z.object({
      id: guid,
      email: z.string().nullable(),
      secciones: z.array(seccionSchema),
      historialDesde: fechaSchema,
      puedeEditarMetas: z.boolean(),
      deficitHabilitado: z.boolean(),
      venceEn: z.string(),
      revocadoEn: z.string().nullable(),
      aperturas: z.number(),
      ultimoAccesoEn: z.string().nullable(),
      creadoEn: z.string(),
      estado: z.enum(["vigente", "vencido", "revocado"]),
    }),
  ),
});
export type MisProfesionales = z.infer<typeof misProfesionalesSchema>;

export const accesoDeSocioSchema = z.object({
  accesoId: guid,
  gimnasioId: guid,
  cadena: z.string(),
  nombre: z.string().nullable(),
  secciones: z.array(seccionSchema),
  venceEn: z.string(),
  revocadoEn: z.string().nullable(),
  puedeEditarMetas: z.boolean(),
  esMenor: z.boolean(),
  vigente: z.boolean(),
});
export type AccesoDeSocio = z.infer<typeof accesoDeSocioSchema>;
export const accesosDeSocioSchema = z.array(accesoDeSocioSchema);

const metaConOrigenSchema = z.object({
  vigenteDesde: fechaSchema,
  tipoDia: tipoDiaSchema,
  kcal: z.number(),
  proteinasG: z.number(),
  carbohidratosG: z.number(),
  grasasG: z.number(),
  aguaMl: numeroONada,
  objetivo: objetivoSchema,
  origen: z.enum(["calculada", "manual", "profesional"]),
});

/** Medidas y fotos tal como las arma la base: igual para el profesional externo y el nutricionista (C-55b). */
export const medidasCompartidasSchema = z.array(
  z.object({
    fecha: fechaSchema,
    pesoKg: numeroONada,
    grasaPct: numeroONada,
    cinturaCm: numeroONada,
    caderaCm: numeroONada,
    brazoCm: numeroONada,
    piernaCm: numeroONada,
    zonas: z.array(z.object({ nombre: z.string(), tipo: z.enum(["perimetro", "pliegue"]), valor: z.number() })),
  }),
);
export const fotosProgresoCompartidasSchema = z.array(
  z.object({ fecha: fechaSchema, pose: z.enum(["frente", "perfil", "espalda"]).nullable(), ruta: z.string() }),
);

export const diarioAbiertoSchema = enlaceAbiertoSchema.omit({ secciones: true, metas: true }).extend({
  accesoId: guid,
  secciones: z.array(seccionSchema),
  metas: z.array(metaConOrigenSchema).optional(),
  puedeEditarMetas: z.boolean(),
  esMenor: z.boolean(),
  deficitHabilitado: z.boolean(),
  cadenaActiva: z.boolean(),
  medidas: medidasCompartidasSchema.optional(),
  fotosProgreso: fotosProgresoCompartidasSchema.optional(),
});
export type DiarioAbierto = z.infer<typeof diarioAbiertoSchema>;

export const diarioLeidoSchema = z.discriminatedUnion("resultado", [
  diarioAbiertoSchema,
  z.object({ resultado: z.literal("NO_DISPONIBLE") }),
]);
export type DiarioLeido = z.infer<typeof diarioLeidoSchema>;

/** Misma forma que `guardar_metas_nutricionales`, sin parámetros del cuestionario: el profesional carga valores. */
const metaDiaSchema = z.object({
  tipoDia: tipoDiaSchema,
  kcal: z.number().int().min(500).max(10_000),
  proteinasG: z.number().min(0).max(1000),
  carbohidratosG: z.number().min(0).max(1000),
  grasasG: z.number().min(0).max(1000),
  aguaMl: z.number().int().min(0).max(10_000).nullable(),
});
export const metaProfesionalSchema = z
  .object({ objetivo: objetivoSchema, metas: z.array(metaDiaSchema).min(1).max(2) })
  .refine(
    (c) => {
      const tipos = c.metas.map((m) => m.tipoDia).sort();
      return (tipos.length === 1 && tipos[0] === "todos") || (tipos.length === 2 && tipos[0] === "descanso" && tipos[1] === "entreno");
    },
    { path: ["metas"] },
  );
export type MetaProfesional = z.infer<typeof metaProfesionalSchema>;

/** Lo que ve quien abre el enlace de la invitación, antes de aceptar (`ver_invitacion_profesional`). */
export const invitacionVistaSchema = z.discriminatedUnion("resultado", [
  z.object({
    resultado: z.literal("OK"),
    cadena: z.string(),
    nombre: z.string().nullable(),
    secciones: z.array(seccionSchema),
    historialDesde: fechaSchema,
    puedeEditarMetas: z.boolean(),
    dias: z.number(),
    venceEn: z.string(),
  }),
  z.object({ resultado: z.literal("NO_DISPONIBLE") }),
]);
export type InvitacionVista = z.infer<typeof invitacionVistaSchema>;
