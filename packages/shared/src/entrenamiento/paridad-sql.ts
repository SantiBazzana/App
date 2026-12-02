import { z } from "zod";
import { tipoEjercicioSchema, tipoRecordSchema, tipoSerieSchema } from "../dominio/enums";

// C-14 (D6): casos de paridad entre packages/shared y la copia en SQL de los cálculos.
// `sqlDeParidad` arma el test pgTAP `supabase/tests/225_paridad_calculos.test.sql`.

const numero = z.number().nullable();

const serieDeCaso = z.strictObject({
  tipoSerie: tipoSerieSchema,
  completada: z.boolean(),
  pesoKg: z.number().optional(),
  reps: z.int().optional(),
  duracionS: z.int().optional(),
  distanciaM: z.number().optional(),
});

export const casosParidadSchema = z.strictObject({
  kilosEfectivos: z.array(
    z.strictObject({ tipo: tipoEjercicioSchema, pesoKg: numero, pesoCorporalKg: numero, esperado: numero }),
  ),
  volumenSerie: z.array(
    z.strictObject({ tipo: tipoEjercicioSchema, serie: serieDeCaso, pesoCorporalKg: numero, esperado: numero }),
  ),
  estimar1RM: z.array(z.strictObject({ kilos: z.number(), reps: z.int(), esperado: numero })),
  recordsDeSerie: z.array(
    z.strictObject({
      tipo: tipoEjercicioSchema,
      serie: serieDeCaso,
      pesoCorporalKg: numero,
      esperado: z.partialRecord(tipoRecordSchema, z.number()),
    }),
  ),
});
export type CasosParidad = z.infer<typeof casosParidadSchema>;

const num = (v: number | null | undefined) => (v == null ? "null::numeric" : `${v}::numeric`);
const ent = (v: number | null | undefined) => (v == null ? "null::integer" : `${v}::integer`);
const texto = (v: string) => `'${v.replace(/'/g, "''")}'`;
const tipoEj = (v: string) => `${texto(v)}::public.tipo_ejercicio`;
const tipoSerie = (v: string) => `${texto(v)}::public.tipo_serie`;

/** Texto completo del test pgTAP, con saltos de línea `\n`. */
export function sqlDeParidad(casos: CasosParidad): string {
  const pruebas: string[] = [];

  casos.kilosEfectivos.forEach((c, i) => {
    pruebas.push(
      `select is(privado.kilos_efectivos(${tipoEj(c.tipo)}, ${num(c.pesoKg)}, ${num(c.pesoCorporalKg)}), ${num(c.esperado)}, ${texto(`kilos efectivos ${i + 1}: ${c.tipo}`)});`,
    );
  });
  casos.volumenSerie.forEach((c, i) => {
    const s = c.serie;
    pruebas.push(
      `select is(privado.volumen_serie(${tipoEj(c.tipo)}, ${tipoSerie(s.tipoSerie)}, ${s.completada}, ${num(s.pesoKg)}, ${ent(s.reps)}, ${num(c.pesoCorporalKg)}), ${num(c.esperado)}, ${texto(`volumen de serie ${i + 1}: ${c.tipo}`)});`,
    );
  });
  casos.estimar1RM.forEach((c, i) => {
    pruebas.push(
      `select is(privado.estimar_1rm(${num(c.kilos)}, ${ent(c.reps)}), ${num(c.esperado)}, ${texto(`Epley ${i + 1}: ${c.kilos} kg x ${c.reps}`)});`,
    );
  });
  casos.recordsDeSerie.forEach((c, i) => {
    const s = c.serie;
    pruebas.push(
      `select is(privado.records_de_serie(${tipoEj(c.tipo)}, ${tipoSerie(s.tipoSerie)}, ${s.completada}, ${num(s.pesoKg)}, ${ent(s.reps)}, ${ent(s.duracionS)}, ${num(s.distanciaM)}, ${num(c.pesoCorporalKg)}), ${texto(JSON.stringify(c.esperado))}::jsonb, ${texto(`récords de serie ${i + 1}: ${c.tipo}`)});`,
    );
  });

  return [
    "-- GENERADO desde packages/shared/src/entrenamiento/casos-paridad.json. No editar a mano:",
    "-- regenerar con `pnpm --filter @app/shared paridad:generar` (C-14, D6).",
    "-- Prueba que la copia en SQL de los cálculos da lo mismo que packages/shared.",
    "begin;",
    "\\ir _helpers.psql",
    "",
    `select plan(${pruebas.length});`,
    "",
    ...pruebas,
    "",
    "select * from finish();",
    "rollback;",
    "",
  ].join("\n");
}
