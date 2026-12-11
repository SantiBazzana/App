import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ErrorDeAccion } from "@/lib/invitaciones/nucleo";
import {
  asignacionesDeLaCadena,
  asignarRutina,
  borrarRutina,
  buscarEjerciciosParaRutina,
  desactivarAsignacion,
  duplicarRutina,
  guardarRutina,
  listarRutinas,
  misAsignaciones,
  obtenerRutina,
  rutinasDePestana,
  sociosParaAsignar,
  unidadDePeso,
  type DatosDeRutina,
} from "./rutinas";

/**
 * C-39 (tarea 2.1): la sección Rutinas del panel contra la Supabase local real, sin mocks.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const CENTRO = "c0000000-0000-4000-8000-000000000001";
const PRESS_BANCA = "f1000000-0000-4000-8000-000000000001";
const SENTADILLA = "f1000000-0000-4000-8000-000000000002";
const EJ_PERSONAL = "f1000000-0000-4000-8000-000000000201";
const CASA = "f3000000-0000-4000-8000-000000000101";
const PLAN = "f3000000-0000-4000-8000-000000000202";
const SANTIAGO = "a0000000-0000-4000-8000-000000000009";
const DOLORES = "a0000000-0000-4000-8000-000000000012";
const MATEO = "a0000000-0000-4000-8000-000000000011";
const ELENA = "a0000000-0000-4000-8000-000000000008";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return cliente;
}
const admin = () => createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "OK";
  } catch (e) {
    return e instanceof ErrorDeAccion ? e.message : String(e);
  }
}

const PREFIJO = `Prueba C-39 ${Date.now()}`;
const datos = (nombre: string, extra: Partial<DatosDeRutina> = {}): DatosDeRutina => ({
  nombre,
  notas: "",
  ejercicios: [
    { ejercicioId: SENTADILLA, seriesObjetivo: 3, repsMin: 8, repsMax: 10, pesoObjetivoKg: 60 },
    { ejercicioId: PRESS_BANCA, seriesObjetivo: 3, repsObjetivo: 8, grupoSuperserie: 1 },
  ],
  ...extra,
});

let consentimientos: string[] = [];

describe.skipIf(!CLAVE_SERVICIO)("Requirement: Rutinas en el panel (contra la base local)", () => {
  beforeAll(async () => {
    // Santiago y Dolores le comparten sus datos a su entrenadora; Mateo no.
    const r = await admin()
      .from("consentimiento")
      .insert([SANTIAGO, DOLORES].map((usuario_id) => ({ usuario_id, gimnasio_id: NORTE, tipo: "compartir_entrenador" as const, version_texto: "v-test" })))
      .select("id");
    if (r.error) throw r.error;
    consentimientos = r.data.map((c) => c.id);
  });

  afterAll(async () => {
    const a = admin();
    const rutinas = await a.from("rutina").select("id").like("nombre", `${PREFIJO}%`);
    const ids = (rutinas.data ?? []).map((r) => r.id);
    if (ids.length) {
      await a.from("asignacion_rutina").update({ activa: false }).in("rutina_id", ids).eq("activa", true);
      await a.from("rutina").update({ borrado_en: new Date().toISOString() }).in("id", ids);
    }
    if (consentimientos.length) await a.from("consentimiento").delete().in("id", consentimientos);
  });

  it("Secciones según el rol: la entrenadora ve lo suyo, lo del gimnasio y lo general; la admin no ve rutinas para asignar", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const deElena = await listarRutinas(elena, NORTE);
    expect(rutinasDePestana(deElena, "mias", ELENA).map((r) => r.id)).toContain(PLAN);
    expect(rutinasDePestana(deElena, "gimnasio", ELENA).map((r) => r.id)).toContain(CASA);
    expect(rutinasDePestana(deElena, "generales", ELENA).length).toBeGreaterThan(0);
    const plan = deElena.find((r) => r.id === PLAN);
    expect(plan).toMatchObject({ tipo: "para_asignar", autor: "Elena E.", asignadas: 1, cantidad: 4 });
    expect(plan?.resumen).toMatch(/y 1 más$/);

    const ana = await ingresar("admin.centro1@ejemplo.test");
    const deAna = await listarRutinas(ana, NORTE);
    expect(deAna.some((r) => r.id === PLAN)).toBe(false);
    expect(rutinasDePestana(deAna, "otros", "x").map((r) => r.nombre)).toContain("Fuerza base 3 días");
  });

  it("La admin crea, edita y borra una plantilla del gimnasio; el entrenador no puede", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const id = await guardarRutina(ana, NORTE, null, "plantilla_gimnasio", datos(`${PREFIJO} Casa B`));
    const detalle = await obtenerRutina(ana, NORTE, id, "x");
    expect(detalle).toMatchObject({ tipo: "plantilla_gimnasio", nombre: `${PREFIJO} Casa B` });
    expect(detalle?.ejercicios.map((e) => [e.ejercicioId, e.repsMin, e.repsMax, e.grupoSuperserie])).toEqual([
      [SENTADILLA, 8, 10, null],
      [PRESS_BANCA, null, null, 1],
    ]);
    expect(detalle?.ejercicios[0]?.tipoEjercicio).toBe("peso_reps");

    await guardarRutina(ana, NORTE, id, "plantilla_gimnasio", datos(`${PREFIJO} Casa B v2`, { ejercicios: [] }));
    expect((await obtenerRutina(ana, NORTE, id, "x"))?.ejercicios).toEqual([]);

    const elena = await ingresar("entrenador.centro@ejemplo.test");
    expect(await codigoDe(guardarRutina(elena, NORTE, id, "plantilla_gimnasio", datos("Mía")))).toBe("SIN_PERMISO");
    expect(await codigoDe(borrarRutina(elena, id))).toBe("SIN_PERMISO");

    await borrarRutina(ana, id);
    expect(await obtenerRutina(ana, NORTE, id, "x")).toBeNull();
  });

  it("Valida antes de llamar a la base: nombre vacío y rango invertido", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    expect(await codigoDe(guardarRutina(elena, NORTE, null, "para_asignar", datos("   ")))).toBe("NOMBRE_RUTINA_INVALIDO");
    expect(
      await codigoDe(guardarRutina(elena, NORTE, null, "para_asignar", datos(`${PREFIJO} X`, { ejercicios: [{ ejercicioId: SENTADILLA, repsMin: 12, repsMax: 8 }] }))),
    ).toBe("EJERCICIOS_INVALIDOS");
    expect(
      await codigoDe(guardarRutina(elena, NORTE, null, "para_asignar", datos(`${PREFIJO} Y`, { ejercicios: [{ ejercicioId: EJ_PERSONAL }] }))),
    ).toBe("EJERCICIO_NO_PERMITIDO");
  });

  it("Asignar una plantilla a dos socios, todo o nada, y desactivar", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const plantilla = await guardarRutina(elena, NORTE, null, "plantilla_entrenador", datos(`${PREFIJO} Fuerza`));

    const fallo = await asignarRutina(elena, NORTE, plantilla, [SANTIAGO, MATEO]).catch((e: unknown) => e);
    expect(fallo).toBeInstanceOf(ErrorDeAccion);
    expect((fallo as ErrorDeAccion).message).toBe("SOCIO_NO_ASIGNABLE");
    expect((fallo as ErrorDeAccion).detalle).toBe(MATEO);

    const asignadas = await asignarRutina(elena, NORTE, plantilla, [SANTIAGO, DOLORES]);
    expect(asignadas).toHaveLength(2);
    const deSantiago = asignadas.find((a) => a.socioId === SANTIAGO);
    const rutina = await obtenerRutina(elena, NORTE, deSantiago?.rutinaId ?? "", ELENA);
    expect(rutina).toMatchObject({ tipo: "para_asignar", nombre: `${PREFIJO} Fuerza · Santiago S.`, origenNombre: `${PREFIJO} Fuerza` });

    const ya = await asignarRutina(elena, NORTE, plantilla, [SANTIAGO]).catch((e: unknown) => e);
    expect((ya as ErrorDeAccion).message).toBe("YA_ASIGNADA");

    const mias = await misAsignaciones(elena, NORTE);
    const fila = mias.find((a) => a.rutinaId === deSantiago?.rutinaId);
    expect(fila).toMatchObject({ socioNombre: "Santiago S.", activa: true });

    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const deLaCadena = await asignacionesDeLaCadena(jefe, NORTE, { entrenadorId: ELENA, sedeId: CENTRO });
    expect(deLaCadena.find((a) => a.rutinaId === deSantiago?.rutinaId)).toMatchObject({ entrenadorNombre: "Elena E.", socioNombre: "Santiago S." });
    expect(await codigoDe(asignacionesDeLaCadena(elena, NORTE, {}))).toBe("SIN_PERMISO");

    await desactivarAsignacion(elena, fila?.asignacionId ?? "");
    expect((await misAsignaciones(elena, NORTE)).find((a) => a.asignacionId === fila?.asignacionId)).toMatchObject({ activa: false });
    expect(await codigoDe(desactivarAsignacion(elena, fila?.asignacionId ?? ""))).toBe("ASIGNACION_INEXISTENTE");
  });

  it("Duplicar: la admin duplica una plantilla general como plantilla del gimnasio", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const original = "f3000000-0000-4000-8000-000000000006";
    const id = await duplicarRutina(ana, NORTE, original, "plantilla_gimnasio", `${PREFIJO} Copia`);
    const copia = await obtenerRutina(ana, NORTE, id, "x");
    const fuente = await obtenerRutina(ana, NORTE, original, "x");
    expect(copia).toMatchObject({ tipo: "plantilla_gimnasio", nombre: `${PREFIJO} Copia` });
    expect(copia?.ejercicios.map((e) => e.ejercicioId)).toEqual(fuente?.ejercicios.map((e) => e.ejercicioId));
  });

  it("Lecturas de las pantallas: socios para asignar, unidad de peso y búsqueda de ejercicios", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const socios = await sociosParaAsignar(elena, NORTE);
    expect(socios.map((x) => x.id).sort()).toEqual([SANTIAGO, DOLORES].sort());
    expect(socios.find((x) => x.id === SANTIAGO)?.visible).toBe("Santiago S.");
    expect(await unidadDePeso(elena, NORTE, ELENA)).toBe("kg");

    const remo = await buscarEjerciciosParaRutina(elena, NORTE, "sentadi", null);
    expect(remo.map((e) => e.id)).toContain(SENTADILLA);
    expect(remo.every((e) => ["global", "gimnasio"].includes(e.ambito))).toBe(true);
    expect(await buscarEjerciciosParaRutina(elena, NORTE, "s", null)).toEqual([]);
  });
});
