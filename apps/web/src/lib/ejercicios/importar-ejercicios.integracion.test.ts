import { createClient } from "@supabase/supabase-js";
import type { Database, EjercicioGlobal, PlantillaGeneral } from "@app/shared";
import { afterAll, describe, expect, it } from "vitest";
import { cargar } from "../../../../../tools/importar-ejercicios";

/**
 * C-10 (tarea 3.2): `cargar` contra la Supabase local real (regla dura 8). La service role local sale de
 * `supabase status -o env` (nunca del código). Claves únicas por corrida: la base no se resetea entre
 * corridas, y lo que se crea se borra al final para no cambiar lo que ven las otras suites.
 */

const URL_BASE = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const corrida = Date.now().toString(36);
const entorno = { SUPABASE_URL: URL_BASE, SUPABASE_SERVICE_ROLE_KEY: CLAVE_SERVICIO };
const base = createClient<Database>(URL_BASE, CLAVE_SERVICIO, { auth: { persistSession: false } });

const ejercicio = (n: number): EjercicioGlobal => ({
  clave: `prueba-${corrida}-${n}`,
  nombre: `Ejercicio de prueba ${corrida} ${n}`,
  equipamiento: "mancuerna",
  musculoPrimario: "hombros",
  musculosSecundarios: ["triceps"],
  tipo: n === 2 ? "duracion" : "peso_reps",
  instrucciones: "Pará derecho y subí los brazos con control.",
  erroresComunes: "Usar impulso.",
});

const ejercicios = [ejercicio(1), ejercicio(2)];
const plantillas: PlantillaGeneral[] = [
  {
    clave: `plantilla-${corrida}`,
    nombre: `Plantilla de prueba ${corrida}`,
    orden: 99,
    ejercicios: [
      { clave: ejercicio(1).clave, orden: 1, seriesObjetivo: 3, repsMin: 8, repsMax: 12, descansoS: 90 },
      { clave: ejercicio(2).clave, orden: 2, seriesObjetivo: 3, duracionObjetivoS: 30, descansoS: 60 },
    ],
  },
];

afterAll(async () => {
  const { data: rutina } = await base.from("rutina").select("id").eq("clave", `plantilla-${corrida}`).maybeSingle();
  if (rutina) {
    await base.from("ejercicio_de_rutina").delete().eq("rutina_id", rutina.id);
    await base.from("rutina").delete().eq("id", rutina.id);
  }
  await base.from("ejercicio").delete().in("clave", ejercicios.map((e) => e.clave));
});

describe("importar ejercicios contra la base local", () => {
  it("la primera carga inserta y la segunda no cambia nada", async () => {
    const primera = await cargar({ ejercicios, plantillas }, entorno);
    expect(primera.ejercicios).toEqual({ insertados: 2, actualizados: 0, sinCambios: 0, omitidos: [], tipoDistinto: [] });
    expect(primera.plantillas).toEqual({ insertadas: 1, actualizadas: 0, sinCambios: 0, omitidas: [] });

    const segunda = await cargar({ ejercicios, plantillas }, entorno);
    expect(segunda.ejercicios).toEqual({ insertados: 0, actualizados: 0, sinCambios: 2, omitidos: [], tipoDistinto: [] });
    expect(segunda.plantillas).toEqual({ insertadas: 0, actualizadas: 0, sinCambios: 1, omitidas: [] });

    const { count } = await base
      .from("ejercicio")
      .select("id", { count: "exact", head: true })
      .in("clave", ejercicios.map((e) => e.clave));
    expect(count).toBe(2);
  });

  it("sin la clave de servicio no carga", async () => {
    await expect(cargar({ ejercicios, plantillas }, { SUPABASE_URL: URL_BASE })).rejects.toThrow("SUPABASE_SERVICE_ROLE_KEY");
  });
});
