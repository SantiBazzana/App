import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cargarMarca, guardarMarca } from "./marca-servicio";

/**
 * C-37 (tarea 2.2): la marca desde el panel contra la Supabase local real, por rol y sin mocks.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

// PNG de 1 × 1 transparente.
const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);
const png = () => new Blob([PNG], { type: "image/png" });

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return cliente;
}
const admin = () => createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);

let original: { color_acento: string | null; logo_path: string | null } = { color_acento: null, logo_path: null };

async function archivosDeNorte(): Promise<string[]> {
  const { data } = await admin().storage.from("marcas").list(NORTE);
  return (data ?? []).map((a) => `${NORTE}/${a.name}`);
}

describe.skipIf(!CLAVE_SERVICIO)("Requirement: Marca editable por el Jefe (contra la base local)", () => {
  beforeAll(async () => {
    const { data } = await admin().from("gimnasio").select("color_acento, logo_path").eq("id", NORTE).single();
    if (data) original = data;
  });

  afterAll(async () => {
    const a = admin();
    const sobrantes = (await archivosDeNorte()).filter((r) => r !== original.logo_path);
    if (sobrantes.length) await a.storage.from("marcas").remove(sobrantes);
    await a.from("gimnasio").update(original).eq("id", NORTE);
  });

  it("Cambiar el color y subir un logo; al reemplazarlo se borra el anterior", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const r1 = await guardarMarca(jefe, NORTE, "#2F80ED", { archivo: png(), quitar: false });
    expect(r1).toEqual({ ok: true, valor: undefined });
    const m1 = await cargarMarca(jefe, NORTE);
    expect(m1.colorAcento).toBe("#2f80ed");
    expect(m1.logoUrl).toMatch(/\/marcas\/b0000000-0000-4000-8000-000000000001\/logo-\d+\.png$/);
    const primero = `${NORTE}/${m1.logoNombre ?? ""}`;

    await new Promise((r) => setTimeout(r, 5));
    const r2 = await guardarMarca(jefe, NORTE, "#2f80ed", { archivo: png(), quitar: false });
    expect(r2.ok).toBe(true);
    const m2 = await cargarMarca(jefe, NORTE);
    expect(m2.logoNombre).not.toBe(m1.logoNombre);
    expect(await archivosDeNorte()).not.toContain(primero);
  });

  it("Quitar el logo: vuelve la inicial y el archivo se borra", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const antes = await cargarMarca(jefe, NORTE);
    const r = await guardarMarca(jefe, NORTE, "#2f80ed", { archivo: null, quitar: true });
    expect(r.ok).toBe(true);
    const m = await cargarMarca(jefe, NORTE);
    expect(m.logoUrl).toBeNull();
    expect(await archivosDeNorte()).not.toContain(`${NORTE}/${antes.logoNombre ?? ""}`);
  });

  it("Logo SVG: no se sube nada", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const antes = await archivosDeNorte();
    const r = await guardarMarca(jefe, NORTE, "#2f80ed", {
      archivo: new Blob(["<svg/>"], { type: "image/svg+xml" }),
      quitar: false,
    });
    expect(r).toMatchObject({ ok: false, error: "LOGO_INVALIDO" });
    expect(await archivosDeNorte()).toEqual(antes);
  });

  it("Color inválido", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    expect(await guardarMarca(jefe, NORTE, "naranja", { archivo: null, quitar: false })).toMatchObject({
      ok: false,
      error: "COLOR_INVALIDO",
    });
  });

  it("Solo el Jefe: la admin de sede no sube ni guarda nada", async () => {
    const adminSede = await ingresar("admin.centro1@ejemplo.test");
    const antes = await archivosDeNorte();
    const r = await guardarMarca(adminSede, NORTE, "#000000", { archivo: png(), quitar: false });
    expect(r).toMatchObject({ ok: false, error: "SIN_PERMISO" });
    expect(await archivosDeNorte()).toEqual(antes);
    const { data } = await admin().from("gimnasio").select("color_acento").eq("id", NORTE).single();
    expect(data?.color_acento).toBe("#2f80ed");
  });
});
