import { z } from "zod";

import { fotosProgresoCompartidasSchema, medidasCompartidasSchema } from "../profesional/acceso.ts";
import { momentoComidaSchema, MOMENTOS_COMIDA, objetivoSchema, type MomentoComida } from "../dominio/enums.ts";
import { totalesDelDia, type ValoresItem } from "./diario.ts";
import { sumarDias, semanaDe } from "./historial.ts";
import { redondear } from "../util/redondear.ts";

/**
 * Dietas del nutricionista de la cadena (C-55). La base congela nombre y valores al guardar; acá van
 * las formas que devuelven sus funciones y las cuentas que comparten el panel y la app.
 */

export const MAX_NOMBRE_DIETA = 80;
export const MAX_INDICACIONES_DIETA = 1000;
export const MAX_NOTA_ITEM_DIETA = 140;
export const MAX_CANTIDAD_TEXTO = 40;
export const MAX_ITEMS_POR_COMIDA = 15;
export const MAX_ITEMS_DIETA = 300;
export const DIAS_DE_DIETA = [1, 2, 3, 4, 5, 6, 7] as const;
export type DiaDeDieta = (typeof DIAS_DE_DIETA)[number];
export const MAX_DIAS_DIARIO_NUTRICIONISTA = 90;

const valor = z.number().min(0).nullable();

export const itemDeDietaSchema = z.object({
  dia: z.number().int().min(1).max(7),
  momento: momentoComidaSchema,
  alimentoId: z.guid().nullable(),
  porcionId: z.guid().nullable(),
  porcionNombre: z.string().nullable(),
  porcionGramos: z.number().nullable(),
  cantidadPorciones: z.number().positive().max(100).nullable(),
  gramos: z.number().positive().max(5000).nullable(),
  cantidadTexto: z.string().max(MAX_CANTIDAD_TEXTO).nullable(),
  nombre: z.string().trim().min(1).max(120),
  kcal: valor,
  proteinasG: valor,
  carbohidratosG: valor,
  grasasG: valor,
  nota: z.string().max(MAX_NOTA_ITEM_DIETA).nullable(),
});
export type ItemDeDieta = z.infer<typeof itemDeDietaSchema>;

export const dietaSchema = z.object({
  nombre: z.string().trim().min(1).max(MAX_NOMBRE_DIETA),
  indicaciones: z.string().trim().max(MAX_INDICACIONES_DIETA),
  items: z
    .array(itemDeDietaSchema)
    .max(MAX_ITEMS_DIETA)
    .refine((items) => {
      const porComida = new Map<string, number>();
      for (const i of items) porComida.set(`${i.dia}-${i.momento}`, (porComida.get(`${i.dia}-${i.momento}`) ?? 0) + 1);
      return [...porComida.values()].every((n) => n <= MAX_ITEMS_POR_COMIDA);
    }),
});
export type DietaEditada = z.infer<typeof dietaSchema>;

/** Lo que recibe `guardar_dieta`: la base resuelve nombre y valores de los alimentos del catálogo. */
export function itemsParaGuardar(items: readonly ItemDeDieta[]): Record<string, string | number>[] {
  return items.map((i) => {
    const r: Record<string, string | number> = { dia: i.dia, momento: i.momento };
    if (i.alimentoId) {
      r.alimentoId = i.alimentoId;
      if (i.porcionId && i.cantidadPorciones !== null) {
        r.porcionId = i.porcionId;
        r.cantidadPorciones = i.cantidadPorciones;
      } else if (i.gramos !== null) {
        r.gramos = i.gramos;
      }
    } else {
      r.nombre = i.nombre.trim();
      if (i.cantidadTexto?.trim()) r.cantidadTexto = i.cantidadTexto.trim();
      for (const c of ["kcal", "proteinasG", "carbohidratosG", "grasasG"] as const) {
        const v = i[c];
        if (v !== null) r[c] = v;
      }
    }
    if (i.nota?.trim()) r.nota = i.nota.trim();
    return r;
  });
}

export interface TotalesDeDiaDeDieta {
  total: ValoresItem;
  porMomento: Record<MomentoComida, ValoresItem>;
  /** Ítems libres sin calorías: no se suman y hay que avisarlo. */
  itemsSinValores: number;
}

export function totalesDeDiaDeDieta(items: readonly ItemDeDieta[], dia: number): TotalesDeDiaDeDieta {
  const delDia = items.filter((i) => i.dia === dia);
  const { total, porMomento } = totalesDelDia(
    delDia.map((i) => ({
      momento: i.momento,
      kcal: i.kcal ?? 0,
      proteinasG: i.proteinasG ?? 0,
      carbohidratosG: i.carbohidratosG ?? 0,
      grasasG: i.grasasG ?? 0,
    })),
  );
  return { total, porMomento, itemsSinValores: delDia.filter((i) => i.kcal === null).length };
}

/** Reemplaza el contenido de los días de destino por el del día de origen. */
export function copiarDia(items: readonly ItemDeDieta[], desde: number, hacia: readonly number[]): ItemDeDieta[] {
  const destinos = hacia.filter((d) => d !== desde);
  const origen = items.filter((i) => i.dia === desde);
  return [
    ...items.filter((i) => !destinos.includes(i.dia)),
    ...destinos.flatMap((dia) => origen.map((i) => ({ ...i, dia }))),
  ];
}

/** 1 = lunes … 7 = domingo. */
export function diaDeSemana(fecha: string): DiaDeDieta {
  const lunes = semanaDe(fecha).desde;
  return (DIAS_DE_DIETA.find((d) => sumarDias(lunes, d - 1) === fecha) ?? 1) as DiaDeDieta;
}

// Hora (sin incluir) hasta la que cada comida principal es "la que sigue".
const HASTA_HORA = [
  ["desayuno", 11],
  ["almuerzo", 15],
  ["merienda", 19],
  ["cena", 24],
] as const satisfies readonly (readonly [MomentoComida, number])[];

/** `items` son los de un solo día. Sin comida principal por delante: la colación o, si no, la última del día. */
export function comidaQueSigue(items: readonly ItemDeDieta[], hora: number): MomentoComida | null {
  const hay = (m: MomentoComida) => items.some((i) => i.momento === m);
  const proxima = HASTA_HORA.find(([m, hasta]) => hora < hasta && hay(m));
  if (proxima) return proxima[0];
  if (hay("colacion")) return "colacion";
  return [...MOMENTOS_COMIDA].reverse().find(hay) ?? null;
}

// ---------------------------------------------------------------------------
// C-55b: cargar al diario y lo que el socio comparte de más
// ---------------------------------------------------------------------------
/** Lo opcional, una por una. Comidas, agua y metas van siempre. */
export const SECCIONES_NUTRICIONISTA = ["fotos", "peso", "medidas", "fotos_progreso"] as const;
export type SeccionNutricionista = (typeof SECCIONES_NUTRICIONISTA)[number];
const seccionNutricionistaSchema = z.enum(SECCIONES_NUTRICIONISTA);

/** Qué interruptores mostrar: un menor no tiene fotos de progreso y lo del cuerpo pide su consentimiento. */
export function seccionesOfrecidas(p: { esMenor: boolean; conMedidas: boolean }) {
  return SECCIONES_NUTRICIONISTA.filter((s) => !(p.esMenor && s === "fotos_progreso")).map((seccion) => ({
    seccion,
    habilitada: p.conMedidas || (seccion !== "medidas" && seccion !== "fotos_progreso"),
  }));
}

/** Los ítems libres no se cargan: sin ningún alimento del catálogo no hay botón. */
export const comidaCargable = (items: readonly ItemDeDieta[]): boolean => items.some((i) => i.alimentoId !== null);

export type MarcaDeDieta = "dieta" | "con_cambios";

export function marcaDeDieta(i: { origen: string; gramos: number | null; gramosDieta: number | null }): MarcaDeDieta | null {
  if (i.origen !== "dieta") return null;
  return i.gramos === i.gramosDieta ? "dieta" : "con_cambios";
}

export const cargaDeDietaSchema = z.discriminatedUnion("resultado", [
  z.object({ resultado: z.literal("OK"), cargaId: z.guid(), cargados: z.number().int(), salteados: z.array(z.string()) }),
  z.object({ resultado: z.literal("YA_CARGADA"), cargadaEn: z.string() }),
]);
export type CargaDeDieta = z.infer<typeof cargaDeDietaSchema>;

// ---------------------------------------------------------------------------
// Lo que devuelve la base
// ---------------------------------------------------------------------------
export const miDietaSchema = z.object({
  seguimiento: z.boolean(),
  dieta: z
    .object({
      nombre: z.string(),
      indicaciones: z.string().nullable(),
      publicadaEn: z.string(),
      autor: z.string().nullable(),
      items: z.array(itemDeDietaSchema),
    })
    .nullable(),
});
export type MiDieta = z.infer<typeof miDietaSchema>;

export const miNutricionistaSchema = z.object({
  disponibles: z.number().int(),
  vinculo: z
    .object({
      nutricionistaId: z.guid(),
      nombre: z.string().nullable(),
      apellido: z.string().nullable(),
      sedes: z.array(z.string()),
      desde: z.string(),
      ultimoAcceso: z.string().nullable(),
      atiende: z.boolean(),
      secciones: z.array(seccionNutricionistaSchema).default([]),
      deficitHabilitadoEn: z.string().nullable().default(null),
    })
    .nullable(),
});
export type MiNutricionista = z.infer<typeof miNutricionistaSchema>;

export const nutricionistaDisponibleSchema = z.object({
  usuario_id: z.guid(),
  nombre: z.string().nullable(),
  apellido: z.string().nullable(),
  sedes: z.array(z.string()).nullable(),
});
export type NutricionistaDisponible = z.infer<typeof nutricionistaDisponibleSchema>;

export const socioDeNutricionSchema = z.object({
  socio_id: z.guid(),
  nombre: z.string().nullable(),
  apellido: z.string().nullable(),
  tiene_borrador: z.boolean(),
  publicada_en: z.string().nullable(),
  ultimo_registro: z.string().nullable(),
  desde: z.string(),
});
export type SocioDeNutricion = z.infer<typeof socioDeNutricionSchema>;

export const dietaParaEditarSchema = z.object({
  version: z.number().int().min(0),
  esBorrador: z.boolean(),
  nombre: z.string().nullable(),
  indicaciones: z.string().nullable(),
  items: z.array(itemDeDietaSchema),
  publicada: z.object({ nombre: z.string(), publicadaEn: z.string() }).nullable(),
});
export type DietaParaEditar = z.infer<typeof dietaParaEditarSchema>;

const comidaDelSocioSchema = z.object({
  fecha: z.string(),
  momento: momentoComidaSchema,
  momentoNombre: z.string().nullable(),
  items: z.array(
    z.object({
      nombre: z.string(),
      gramos: z.number().nullable(),
      kcal: z.number(),
      proteinasG: z.number(),
      carbohidratosG: z.number(),
      grasasG: z.number(),
      origen: z.string().optional(),
      conCambios: z.boolean().optional(),
    }),
  ),
  /** Solo si el socio comparte las fotos de sus platos. */
  fotoRuta: z.string().optional(),
});
export type ComidaDelSocio = z.infer<typeof comidaDelSocioSchema>;

const metaDelSocioSchema = z.object({
  vigenteDesde: z.string(),
  tipoDia: z.enum(["entreno", "descanso", "todos"]),
  kcal: z.number(),
  proteinasG: z.number(),
  carbohidratosG: z.number(),
  grasasG: z.number(),
  aguaMl: z.number().nullable(),
  objetivo: objetivoSchema,
  origen: z.enum(["calculada", "manual", "profesional"]),
});
export type MetaDelSocio = z.infer<typeof metaDelSocioSchema>;

export const fichaNutricionSchema = z.discriminatedUnion("resultado", [
  z.object({ resultado: z.literal("NO_DISPONIBLE") }),
  z.object({
    resultado: z.literal("OK"),
    hoy: z.string(),
    desde: z.string(),
    nombre: z.string().nullable(),
    sedes: z.array(z.string()),
    esMenor: z.boolean(),
    vinculoDesde: z.string(),
    comidas: z.array(comidaDelSocioSchema),
    agua: z.array(z.object({ fecha: z.string(), ml: z.number() })),
    metas: z.array(metaDelSocioSchema),
    publicada: z.object({ nombre: z.string(), publicadaEn: z.string() }).nullable(),
    borrador: z.object({ nombre: z.string(), actualizadaEn: z.string() }).nullable(),
    secciones: z.array(seccionNutricionistaSchema),
    deficitHabilitado: z.boolean(),
    deficitHabilitadoEn: z.string().nullable(),
    tutorAutorizadoEn: z.string().nullable(),
    peso: z.array(z.object({ fecha: z.string(), kg: z.number() })).optional(),
    medidas: medidasCompartidasSchema.optional(),
    fotosProgreso: fotosProgresoCompartidasSchema.optional(),
  }),
]);
export type FichaNutricion = z.infer<typeof fichaNutricionSchema>;

/** Metas vigentes: las de la última fecha cargada (una para todos los días, o entreno y descanso). */
export function metasVigentes(metas: readonly MetaDelSocio[]): MetaDelSocio[] {
  const ultima = metas.reduce((max, m) => (m.vigenteDesde > max ? m.vigenteDesde : max), "");
  return metas.filter((m) => m.vigenteDesde === ultima);
}

export interface DiaDelDiario {
  fecha: string;
  conRegistro: boolean;
  total: ValoresItem;
  comidas: ComidaDelSocio[];
  aguaMl: number | null;
}

/** Un renglón por día del período, del más nuevo al más viejo; el promedio cuenta solo los días con comidas. */
export function diasDelDiario(
  comidas: readonly ComidaDelSocio[],
  agua: readonly { fecha: string; ml: number }[],
  desde: string,
  hasta: string,
): { dias: DiaDelDiario[]; diasConRegistro: number; promedio: ValoresItem | null } {
  const dias: DiaDelDiario[] = [];
  for (let fecha = hasta; fecha >= desde; fecha = sumarDias(fecha, -1)) {
    const delDia = comidas.filter((c) => c.fecha === fecha);
    const { total } = totalesDelDia(delDia.flatMap((c) => c.items.map((i) => ({ ...i, momento: c.momento }))));
    dias.push({
      fecha,
      conRegistro: delDia.some((c) => c.items.length > 0),
      total,
      comidas: delDia,
      aguaMl: agua.find((a) => a.fecha === fecha)?.ml ?? null,
    });
  }
  const conRegistro = dias.filter((d) => d.conRegistro);
  const media = (c: keyof ValoresItem) => redondear(conRegistro.reduce((a, d) => a + d.total[c], 0) / conRegistro.length, 0);
  return {
    dias,
    diasConRegistro: conRegistro.length,
    promedio: conRegistro.length
      ? { kcal: media("kcal"), proteinasG: media("proteinasG"), carbohidratosG: media("carbohidratosG"), grasasG: media("grasasG") }
      : null,
  };
}
