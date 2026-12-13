import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { describe, expect, it } from "vitest";
import { ErrorDeAccion } from "@/lib/invitaciones/nucleo";
import { alcanceDeAviso, avisosDelPanel, restantesHoy } from "./avisos";

/**
 * C-43: la sección Avisos del panel contra la Supabase local real, sin mocks. Las reglas finas (límite
 * diario, segmentos, destinatarios) las prueba pgTAP (565 y 570); acá, que el servicio valida las
 * respuestas y que cada rol llega hasta donde le toca. No envía avisos: gastaría el límite del día.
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

describe("Requirement: Avisos a los socios en el panel (contra la base local)", () => {
  it("el Jefe ve cuántos avisos le quedan, el alcance de toda la cadena y el historial", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const restantes = await restantesHoy(jefe, NORTE);
    expect(restantes).toBeGreaterThanOrEqual(0);
    expect(restantes).toBeLessThanOrEqual(5);
    const todos = await alcanceDeAviso(jefe, NORTE, null, false);
    const enRiesgo = await alcanceDeAviso(jefe, NORTE, null, true);
    expect(enRiesgo).toBeLessThanOrEqual(todos);
    expect(Array.isArray(await avisosDelPanel(jefe, NORTE))).toBe(true);
  });

  it("el alcance de una sede nunca supera al de la cadena", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    expect(await alcanceDeAviso(jefe, NORTE, CENTRO, false)).toBeLessThanOrEqual(await alcanceDeAviso(jefe, NORTE, null, false));
  });

  it("la admin de sede no manda a toda la cadena", async () => {
    const admin = await ingresar("admin.centro1@ejemplo.test");
    expect(await codigoDe(alcanceDeAviso(admin, NORTE, null, false))).toBe("SIN_PERMISO");
    expect(await codigoDe(alcanceDeAviso(admin, NORTE, CENTRO, false))).toBe("OK");
  });

  it("el entrenador no manda avisos ni los lee", async () => {
    const entrenador = await ingresar("entrenador.centro@ejemplo.test");
    expect(await codigoDe(restantesHoy(entrenador, NORTE))).toBe("SIN_PERMISO");
    expect(await codigoDe(alcanceDeAviso(entrenador, NORTE, CENTRO, false))).toBe("SIN_PERMISO");
    expect(await codigoDe(avisosDelPanel(entrenador, NORTE))).toBe("SIN_PERMISO");
  });
});
