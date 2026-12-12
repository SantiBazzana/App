import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, describe, expect, it } from "vitest";
import { ErrorDeAccion } from "@/lib/invitaciones/nucleo";
import { guardarUmbral, metricasDelPanel, sociosEnRiesgo, umbralDe } from "./metricas";

/**
 * C-42: la sección Métricas del panel contra la Supabase local real, sin mocks. Los números exactos
 * los prueba pgTAP (545 y 550); acá, que el servicio valida la respuesta y respeta el alcance.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const CENTRO = "c0000000-0000-4000-8000-000000000001";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return cliente;
}

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "OK";
  } catch (e) {
    return e instanceof ErrorDeAccion ? e.message : String(e);
  }
}

const TODOS = { sedeId: null, tramo: null, hasta: 50 };

describe("Requirement: Métricas y socios en riesgo en el panel (contra la base local)", () => {
  afterAll(async () => {
    await guardarUmbral(await ingresar("jefe.norte@ejemplo.test"), NORTE, "10");
  });

  it("el Jefe lee las métricas y el total de la lista coincide con el número en riesgo", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const m = await metricasDelPanel(jefe, NORTE, null);
    const lista = await sociosEnRiesgo(jefe, NORTE, TODOS);
    expect(m.umbral).toBe(10);
    expect(lista.total).toBe(m.enRiesgo);
    expect(lista.filas.length).toBe(Math.min(lista.total, 50));
  });

  it("el filtro por sede llega a la base", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const todos = await metricasDelPanel(jefe, NORTE, null);
    const centro = await metricasDelPanel(jefe, NORTE, CENTRO);
    expect(centro.socios).toBeLessThanOrEqual(todos.socios);
  });

  it("el entrenador no lee nada", async () => {
    const entrenador = await ingresar("entrenador.centro@ejemplo.test");
    expect(await codigoDe(metricasDelPanel(entrenador, NORTE, null))).toBe("SIN_PERMISO");
    expect(await codigoDe(sociosEnRiesgo(entrenador, NORTE, TODOS))).toBe("SIN_PERMISO");
  });

  it("el Jefe cambia el umbral; un valor fuera de rango ni llega a la base", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    expect(await guardarUmbral(jefe, NORTE, "3")).toEqual({ ok: false });
    expect(await guardarUmbral(jefe, NORTE, "21")).toEqual({ ok: true, dias: 21 });
    expect(await umbralDe(jefe, NORTE)).toBe(21);
  });

  it("la admin de sede ve el umbral pero no lo cambia", async () => {
    const admin = await ingresar("admin.centro1@ejemplo.test");
    expect(await umbralDe(admin, NORTE)).toBeGreaterThanOrEqual(5);
    expect(await codigoDe(guardarUmbral(admin, NORTE, "15"))).toBe("SIN_PERMISO");
  });
});
