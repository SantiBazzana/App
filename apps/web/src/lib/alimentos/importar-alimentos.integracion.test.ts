import { createClient } from "@supabase/supabase-js";
import type { AlimentoImportado, Database } from "@app/shared";
import { describe, expect, it } from "vitest";
import { cargar, TAMANO_LOTE } from "../../../../../tools/importar-alimentos";

/**
 * C-21 (tarea 3.2): `cargar` contra la Supabase local real (regla dura 8). La service role local sale de
 * `supabase status -o env` (nunca del código). Referencias únicas por corrida: la base no se resetea entre corridas.
 */

const URL_BASE = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const corrida = Date.now().toString(36);
const entorno = { SUPABASE_URL: URL_BASE, SUPABASE_SERVICE_ROLE_KEY: CLAVE_SERVICIO };
const base = createClient<Database>(URL_BASE, CLAVE_SERVICIO, { auth: { persistSession: false } });

const alimento = (n: number): AlimentoImportado => ({
  fuente: "usda",
  fuenteRef: `prueba-${corrida}-${n}`,
  nombre: `Alimento de prueba ${corrida} ${n}`,
  categoria: "verduras",
  sinonimos: [`sinonimo ${n}`],
  kcal: 20,
  proteinas: 1,
  carbohidratos: 4,
  grasas: 0.1,
  fibra: 1.5,
  azucares: null,
  sodioMg: 5,
  porciones: [{ nombre: "unidad", gramos: 100 + n }],
});

const contar = async (tabla: "alimento" | "porcion_alimento") => {
  const consulta =
    tabla === "alimento"
      ? base.from("alimento").select("id", { count: "exact", head: true }).like("fuente_ref", `prueba-${corrida}-%`)
      : base.from("porcion_alimento").select("id, alimento!inner(fuente_ref)", { count: "exact", head: true }).like("alimento.fuente_ref", `prueba-${corrida}-%`);
  const { count, error } = await consulta;
  if (error) throw error;
  return count ?? 0;
};

describe("Script tools:importar-alimentos — carga", () => {
  // Más de un lote, para probar el corte en lotes.
  const lote = Array.from({ length: TAMANO_LOTE + 3 }, (_, i) => alimento(i));

  it("primera carga: inserta todo en lotes de 500", async () => {
    const r = await cargar(lote, entorno);
    expect(r).toMatchObject({ insertados: TAMANO_LOTE + 3, actualizados: 0, sinCambios: 0, porcionesNuevas: TAMANO_LOTE + 3 });
    expect(await contar("alimento")).toBe(TAMANO_LOTE + 3);
  });

  it("Segunda carga sin cambios: no duplica alimentos ni porciones", async () => {
    const r = await cargar(lote, entorno);
    expect(r).toMatchObject({ insertados: 0, actualizados: 0, sinCambios: TAMANO_LOTE + 3, porcionesNuevas: 0 });
    expect(await contar("alimento")).toBe(TAMANO_LOTE + 3);
    expect(await contar("porcion_alimento")).toBe(TAMANO_LOTE + 3);
  });

  it("sin la service role no carga nada", async () => {
    await expect(cargar([alimento(9999)], { SUPABASE_URL: URL_BASE })).rejects.toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });
});
