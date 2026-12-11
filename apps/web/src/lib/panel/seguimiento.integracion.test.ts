import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { falloDe } from "@/lib/invitaciones/nucleo";
import {
  borrarComentario,
  comentar,
  comentariosDelEntrenamiento,
  detalleDeEntrenamiento,
  editarComentario,
  entrenamientosDeLaFicha,
  fichaDelSocio,
  progresoEnLaFicha,
} from "./seguimiento";
import { sociosDelEntrenador } from "./socios";

/**
 * C-40 (tarea 3.6): la ficha del socio y los comentarios del panel contra la Supabase local real,
 * sin mocks. Crea sus datos con la service role y los borra al terminar.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const CENTRO = "c0000000-0000-4000-8000-000000000001";
const PRESS_BANCA = "f1000000-0000-4000-8000-000000000001";
const SANTIAGO = "a0000000-0000-4000-8000-000000000009";
const DOLORES = "a0000000-0000-4000-8000-000000000012";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

const T_VIS = "e4040000-0000-4000-8000-000000000001";
const T_VIS2 = "e4040000-0000-4000-8000-000000000002";
const T_OCULTO = "e4040000-0000-4000-8000-000000000003";
const D_VIS = "e4040000-0000-4000-8000-000000000101";
const D_VIS2 = "e4040000-0000-4000-8000-000000000102";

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
    const r = falloDe(e);
    return r.ok ? "OK" : r.error;
  }
}

const hace = (dias: number, horas = 0) => new Date(Date.now() - dias * 86_400_000 + horas * 3_600_000).toISOString();

async function limpiar() {
  const a = admin();
  await a.from("entrenamiento").delete().in("id", [T_VIS, T_VIS2, T_OCULTO]);
  await a.from("consentimiento").delete().eq("usuario_id", SANTIAGO).eq("gimnasio_id", NORTE).eq("tipo", "compartir_entrenador");
}

async function otorgar() {
  const { error } = await admin()
    .from("consentimiento")
    .insert({ usuario_id: SANTIAGO, gimnasio_id: NORTE, tipo: "compartir_entrenador", version_texto: "v-prueba-c40" });
  if (error) throw error;
}

beforeAll(async () => {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY para preparar los datos");
  await limpiar();
  await otorgar();
  const a = admin();
  const base = { usuario_id: SANTIAGO, gimnasio_id: NORTE, sede_id: CENTRO, dispositivo_id: "prueba-c40", version: 1 };
  const { error: e1 } = await a.from("entrenamiento").insert([
    { ...base, id: T_VIS, titulo: "Empuje C-40", notas: "Me costó la última serie", foto_path: "x/foto.jpg", inicio: hace(1), fin: hace(1, 1), visible_entrenador: true },
    { ...base, id: T_VIS2, titulo: "Empuje viejo C-40", inicio: hace(20), fin: hace(20, 1), visible_entrenador: true },
    { ...base, id: T_OCULTO, titulo: "Oculto C-40", inicio: hace(2), fin: hace(2, 1), visible_entrenador: false },
  ]);
  if (e1) throw e1;
  const { error: e2 } = await a.from("ejercicio_de_entrenamiento").insert([
    { id: D_VIS, entrenamiento_id: T_VIS, ejercicio_id: PRESS_BANCA, orden: 1, nota: "Agarre cerrado" },
    { id: D_VIS2, entrenamiento_id: T_VIS2, ejercicio_id: PRESS_BANCA, orden: 1 },
  ]);
  if (e2) throw e2;
  const { error: e3 } = await a.from("serie_registrada").insert([
    { ejercicio_entrenamiento_id: D_VIS, numero: 1, tipo_serie: "calentamiento", peso_kg: 40, reps: 10, completada: true, completada_en: hace(1) },
    { ejercicio_entrenamiento_id: D_VIS, numero: 2, tipo_serie: "normal", peso_kg: 80, reps: 5, rpe: 8, completada: true, completada_en: hace(1) },
    { ejercicio_entrenamiento_id: D_VIS2, numero: 1, tipo_serie: "normal", peso_kg: 70, reps: 5, completada: true, completada_en: hace(1) },
  ]);
  if (e3) throw e3;
});

afterAll(limpiar);

/** Entrenamientos visibles y terminados de Santiago en Norte (el seed ya trae alguno), desde una fecha. */
async function visiblesDesde(desde: string): Promise<number> {
  const { count, error } = await admin()
    .from("entrenamiento")
    .select("id", { count: "exact", head: true })
    .eq("usuario_id", SANTIAGO)
    .eq("gimnasio_id", NORTE)
    .eq("visible_entrenador", true)
    .not("fin", "is", null)
    .is("borrado_en", null)
    .gte("inicio", desde);
  if (error) throw error;
  return count ?? 0;
}

describe("ficha del socio para la entrenadora", () => {
  it("la lista trae el último entrenamiento visible y las últimas 4 semanas", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const socios = await sociosDelEntrenador(elena, NORTE, "");
    const santiago = socios.find((s) => s.usuarioId === SANTIAGO);
    expect(santiago?.ultimoEntrenamiento).not.toBeNull();
    expect(Date.parse(santiago?.ultimoEntrenamiento ?? "")).toBeGreaterThan(Date.parse(hace(1.5)));
    expect(santiago?.entrenamientos4Semanas).toBe(await visiblesDesde(hace(28)));
  });

  it("la ficha resume solo los visibles y lista del más nuevo al más viejo", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const ficha = await fichaDelSocio(elena, NORTE, SANTIAGO, new Date());
    expect(ficha?.resumen.totalVisibles).toBe(await visiblesDesde("2000-01-01"));
    expect(ficha?.sedes).toContain("Centro");
    // De a uno, siguiendo el cursor: del más nuevo al más viejo, sin el oculto.
    const ids: string[] = [];
    let cursor = null;
    do {
      const pagina = await entrenamientosDeLaFicha(elena, NORTE, SANTIAGO, cursor, 1);
      ids.push(...pagina.filas.map((f) => f.id));
      cursor = pagina.siguiente;
    } while (cursor && ids.length < 50);
    expect(ids).toHaveLength(ficha?.resumen.totalVisibles ?? -1);
    expect(ids.indexOf(T_VIS)).toBeLessThan(ids.indexOf(T_VIS2));
    expect(ids).not.toContain(T_OCULTO);
  });

  it("el progreso usa solo series visibles y sin calentamiento", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const p = await progresoEnLaFicha(elena, NORTE, SANTIAGO, null, new Date(Date.now() - 90 * 86_400_000));
    expect(p.elegido?.ejercicioId).toBe(PRESS_BANCA);
    const fechas = p.progreso.puntos.map((x) => Date.parse(x.inicio));
    expect(fechas).toContain(Date.parse((await detalleDeEntrenamiento(elena, T_VIS))?.inicio ?? ""));
    expect(fechas).not.toContain(Date.parse(hace(2)));
    // El calentamiento de 40 kg nunca es el mejor peso de su sesión.
    const delVisible = p.progreso.puntos.find((x) => Date.parse(x.inicio) > Date.parse(hace(1.5)));
    expect(delVisible?.mejorPesoKg).toBe(80);
  });

  it("el detalle trae ejercicios, series y nota, nunca la foto", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const d = await detalleDeEntrenamiento(elena, T_VIS);
    expect(d?.titulo).toBe("Empuje C-40");
    expect(d?.sede).toBe("Centro");
    expect(d?.ejercicios[0]?.series.map((s) => s.tipoSerie)).toEqual(["calentamiento", "normal"]);
    expect(d?.ejercicios[0]?.nota).toBe("Agarre cerrado");
    expect(JSON.stringify(d)).not.toContain("foto");
    expect(await detalleDeEntrenamiento(elena, T_OCULTO)).toBeNull();
  });

  it("otra socia que no comparte: sin ficha", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    expect(await fichaDelSocio(elena, NORTE, DOLORES, new Date())).toBeNull();
  });

  it("la admin de sede sin rol de entrenador no ve la ficha", async () => {
    const adminSede = await ingresar("admin.centro1@ejemplo.test");
    expect(await fichaDelSocio(adminSede, NORTE, SANTIAGO, new Date())).toBeNull();
    expect(await detalleDeEntrenamiento(adminSede, T_VIS)).toBeNull();
  });
});

describe("comentarios desde el panel", () => {
  it("comenta, edita y borra el propio; no toca el ajeno", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const id = await comentar(elena, { entrenamientoId: T_VIS, texto: "  Buen trabajo  " });
    let lista = await comentariosDelEntrenamiento(elena, T_VIS);
    expect(lista).toMatchObject([{ id, texto: "Buen trabajo", esPropio: true, editado: false }]);

    await editarComentario(elena, { comentarioId: id, texto: "Muy buen trabajo" });
    lista = await comentariosDelEntrenamiento(elena, T_VIS);
    expect(lista[0]?.texto).toBe("Muy buen trabajo");

    const ezequiel = await ingresar("entrenador.dos@ejemplo.test");
    expect(await codigoDe(editarComentario(ezequiel, { comentarioId: id, texto: "Pisado" }))).toBe("SIN_PERMISO");
    expect(await codigoDe(borrarComentario(ezequiel, id))).toBe("SIN_PERMISO");

    const santiago = await ingresar("socio.centro@ejemplo.test");
    expect((await comentariosDelEntrenamiento(santiago, T_VIS))[0]?.autorNombre).toBeTruthy();

    await borrarComentario(elena, id);
    expect(await comentariosDelEntrenamiento(elena, T_VIS)).toEqual([]);
  });

  it("valida el texto y rechaza con SIN_PERMISO si el socio dejó de compartir", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    expect(await codigoDe(comentar(elena, { entrenamientoId: T_VIS, texto: "   " }))).toBe("TEXTO_INVALIDO");
    expect(await codigoDe(comentar(elena, { entrenamientoId: T_VIS, texto: "a".repeat(1001) }))).toBe("TEXTO_INVALIDO");

    const { error } = await admin()
      .from("consentimiento")
      .update({ retirado_en: new Date().toISOString() })
      .eq("usuario_id", SANTIAGO)
      .eq("gimnasio_id", NORTE)
      .eq("tipo", "compartir_entrenador")
      .is("retirado_en", null);
    if (error) throw error;
    try {
      expect(await codigoDe(comentar(elena, { entrenamientoId: T_VIS, texto: "Hola" }))).toBe("SIN_PERMISO");
      expect(await fichaDelSocio(elena, NORTE, SANTIAGO, new Date())).toBeNull();
      expect(await detalleDeEntrenamiento(elena, T_VIS)).toBeNull();
    } finally {
      await admin().from("consentimiento").delete().eq("usuario_id", SANTIAGO).eq("gimnasio_id", NORTE).eq("tipo", "compartir_entrenador");
      await otorgar();
    }
  });
});
