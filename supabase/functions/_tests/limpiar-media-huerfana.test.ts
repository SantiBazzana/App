import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";

/**
 * C-26 (D3, tarea 2.3): `limpiar-media-huerfana` contra la Supabase local real, con las funciones
 * servidas (`pnpm test:funciones`). Las fotos se suben en una carpeta propia de esta corrida.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const CLAVE = `clave-media-${Date.now().toString(36)}`;
const BUCKET = "ejercicios-media";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

function admin() {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  return createClient<Database>(URL, CLAVE_SERVICIO, { auth: { persistSession: false, autoRefreshToken: false } });
}

function sql(consulta: string): string {
  return execFileSync("docker", ["exec", CONTENEDOR_DB, "psql", "-U", "postgres", "-Atc", consulta], {
    encoding: "utf8",
  }).trim();
}

async function llamar(encabezados: Record<string, string> = {}): Promise<{ estado: number; cuerpo: unknown }> {
  const respuesta = await fetch(`${URL}/functions/v1/limpiar-media-huerfana`, {
    method: "POST",
    headers: { apikey: CLAVE_PUBLICA, "Content-Type": "application/json", ...encabezados },
    body: "{}",
  });
  return { estado: respuesta.status, cuerpo: await respuesta.json() };
}

const carpeta = `${NORTE}/${randomUUID()}`;
const ejercicios: string[] = [];

async function subir(nombre: string, horas: number): Promise<string> {
  const ruta = `${carpeta}/${nombre}`;
  const { error } = await admin().storage.from(BUCKET).upload(ruta, new Blob([JPEG], { type: "image/jpeg" }));
  if (error) throw error;
  sql(`update storage.objects set created_at = now() - interval '${horas} hours'
       where bucket_id = '${BUCKET}' and name = '${ruta}'`);
  return ruta;
}

async function existentes(): Promise<string[]> {
  const { data, error } = await admin().storage.from(BUCKET).list(carpeta);
  if (error) throw error;
  return (data ?? []).map((archivo) => archivo.name).sort();
}

afterAll(async () => {
  sql("delete from vault.secrets where name = 'clave_limpieza'");
  if (ejercicios.length > 0) sql(`delete from public.ejercicio where id in ('${ejercicios.join("','")}')`);
  const quedan = await existentes();
  if (quedan.length > 0) await admin().storage.from(BUCKET).remove(quedan.map((n) => `${carpeta}/${n}`));
});

describe("limpiar-media-huerfana", () => {
  it("sin la clave de la tarea rechaza la llamada y no borra nada", async () => {
    sql("delete from vault.secrets where name = 'clave_limpieza'");
    sql(`select vault.create_secret('${CLAVE}', 'clave_limpieza')`);
    await subir("huerfana-rechazo.jpg", 48);

    expect((await llamar()).estado).toBe(401);
    expect((await llamar({ "x-clave-limpieza": "otra" })).estado).toBe(401);
    expect(await existentes()).toContain("huerfana-rechazo.jpg");
  });

  it("borra solo las fotos huérfanas de más de 24 horas", async () => {
    const enUso = await subir("en-uso.jpg", 48);
    await subir("nueva.jpg", 1);
    // El ejercicio va por SQL: sus checks usan funciones que el service role no ejecuta.
    const id = randomUUID();
    ejercicios.push(id);
    sql(`insert into public.ejercicio (id, ambito, gimnasio_id, usuario_id, nombre, equipamiento, musculo_primario, tipo, media_path)
         select '${id}', 'personal', '${NORTE}', id, 'Zeta limpieza ${id.slice(0, 8)}', 'otro', 'gluteos', 'peso_reps', '${enUso}'
         from auth.users where email = 'socio.centro@ejemplo.test'`);

    const r = await llamar({ "x-clave-limpieza": CLAVE });
    expect(r.estado).toBe(200);
    expect(await existentes()).toEqual(["en-uso.jpg", "nueva.jpg"]);
  });
});
