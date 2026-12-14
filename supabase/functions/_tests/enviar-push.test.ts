import { execFileSync } from "node:child_process";
import { afterAll, describe, expect, it } from "vitest";

/**
 * C-43 (D2): `enviar-push` contra la Supabase local real, con las funciones servidas
 * (`pnpm test:funciones`). La lógica de lotes, tickets y reintentos se prueba en
 * packages/shared con un Expo simulado; acá se prueba la puerta: sin la clave de la tarea no
 * entra nadie, y con ella responde aunque no haya nada para mandar.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const CLAVE = `clave-push-${Date.now().toString(36)}`;

function sql(consulta: string): string {
  return execFileSync("docker", ["exec", CONTENEDOR_DB, "psql", "-U", "postgres", "-Atc", consulta], {
    encoding: "utf8",
  }).trim();
}

async function llamar(encabezados: Record<string, string> = {}, metodo = "POST"): Promise<{ estado: number; cuerpo: unknown }> {
  const respuesta = await fetch(`${URL}/functions/v1/enviar-push`, {
    method: metodo,
    headers: { apikey: CLAVE_PUBLICA, "Content-Type": "application/json", ...encabezados },
    body: metodo === "POST" ? "{}" : undefined,
  });
  return { estado: respuesta.status, cuerpo: await respuesta.json() };
}

afterAll(() => {
  sql("delete from vault.secrets where name = 'clave_limpieza'");
});

describe("enviar-push", () => {
  it("rechaza la llamada sin la clave de la tarea", async () => {
    sql("delete from vault.secrets where name = 'clave_limpieza'");
    sql(`select vault.create_secret('${CLAVE}', 'clave_limpieza')`);
    expect((await llamar()).estado).toBe(401);
    expect((await llamar({ "x-clave-limpieza": "otra" })).estado).toBe(401);
  });

  it("solo acepta POST", async () => {
    expect((await llamar({ "x-clave-limpieza": CLAVE }, "GET")).estado).toBe(405);
  });

  it("con la clave y sin pendientes responde ok", async () => {
    sql("update public.notificacion set push_estado = 'omitida' where push_estado = 'pendiente'");
    const r = await llamar({ "x-clave-limpieza": CLAVE });
    expect(r.estado).toBe(200);
    expect(r.cuerpo).toEqual({ ok: true, mensajes: 0, notificaciones: 0 });
  });
});
