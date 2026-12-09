import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { cadenasDelStaff, cargarContextoDelPanel, tieneAccesoAlPanel } from "./contexto";
import { resumenDeInicio } from "./inicio";

/**
 * C-35 (tareas 2.1 a 2.4): contexto, guardas e Inicio del panel contra la Supabase local real, sin mocks
 * (regla dura 8). Usa los usuarios ficticios del seed. La persona staff de dos cadenas, la membresía en
 * baja y la cadena suspendida se crean acá con la service role local y se borran al final.
 *
 *   pnpm --filter web test:integracion
 *
 * La service role local NO va en el código: SUPABASE_SERVICE_ROLE_KEY (sale de `supabase status -o env`).
 */

type Cliente = SupabaseClient<Database>;
const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTRASENA = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SUR = "b0000000-0000-4000-8000-000000000002";
const SEDE_CENTRO = "c0000000-0000-4000-8000-000000000001";
const SEDE_NORTE = "c0000000-0000-4000-8000-000000000002";
const SEDE_UNICA = "c0000000-0000-4000-8000-000000000003";
const corrida = Date.now().toString(36);

const opciones = { auth: { persistSession: false, autoRefreshToken: false } };
const nuevoCliente = (): Cliente => createClient<Database>(URL, CLAVE_PUBLICA, opciones);
const servicio = (): Cliente => {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  return createClient<Database>(URL, CLAVE_SERVICIO, opciones);
};

async function ingresar(email: string): Promise<Cliente> {
  const cliente = nuevoCliente();
  const { error } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (error) throw error;
  return cliente;
}

function sinError<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data;
}

function fila<T>(r: { data: T; error: unknown }): NonNullable<T> {
  const data = sinError(r);
  if (data === null || data === undefined) throw new Error("sin fila");
  return data;
}

// Datos temporales de esta corrida
const emailDos = `staff.dos.cadenas.${corrida}@ejemplo.test`;
const emailBaja = `entrenador.baja.${corrida}@ejemplo.test`;
const slugSuspendida = `suspendida-${corrida}`;
let idDos = "";
let idBaja = "";
let idSuspendida = "";

async function crearUsuario(email: string, nombre: string): Promise<string> {
  const r = await servicio().auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true, user_metadata: { nombre, apellido: "Prueba" } });
  if (r.error) throw r.error;
  return r.data.user.id;
}

async function membresia(usuario: string, gimnasio: string, rol: Database["public"]["Enums"]["rol_membresia"], sede: string | null, baja = false) {
  const s = servicio();
  const m = fila(
    await s
      .from("membresia")
      .insert({ usuario_id: usuario, gimnasio_id: gimnasio, rol, estado: baja ? "baja" : "activa", baja_en: baja ? new Date().toISOString() : null })
      .select("id")
      .single(),
  );
  if (sede) sinError(await s.from("membresia_sede").insert({ membresia_id: m.id, sede_id: sede, origen: "asignada" }));
}

beforeAll(async () => {
  const s = servicio();
  idSuspendida = fila(
    await s.from("gimnasio").insert({ nombre: `Suspendida ${corrida}`, slug: slugSuspendida, estado: "suspendido", color_acento: "#4cc3ff" }).select("id").single(),
  ).id;
  idDos = await crearUsuario(emailDos, "Marina");
  await membresia(idDos, NORTE, "entrenador", SEDE_CENTRO);
  await membresia(idDos, SUR, "admin_sede", SEDE_UNICA);
  await membresia(idDos, idSuspendida, "jefe_admin", null);
  idBaja = await crearUsuario(emailBaja, "Beto");
  await membresia(idBaja, NORTE, "entrenador", SEDE_CENTRO, true);
});

afterAll(async () => {
  const s = servicio();
  for (const id of [idDos, idBaja]) if (id) await s.auth.admin.deleteUser(id);
  if (idSuspendida) {
    await s.from("membresia").delete().eq("gimnasio_id", idSuspendida);
    await s.from("perfil_cadena").delete().eq("gimnasio_id", idSuspendida);
    await s.from("gimnasio").delete().eq("id", idSuspendida);
  }
});

describe("Requirement: Acceso al panel de una cadena", () => {
  it("Administradora de su cadena: contexto con su rol y su sede", async () => {
    const ctx = await cargarContextoDelPanel(await ingresar("admin.centro1@ejemplo.test"), "cadena-norte");
    expect(ctx.acceso).toBe("ok");
    if (ctx.acceso !== "ok") return;
    expect(ctx.cadena).toMatchObject({ id: NORTE, slug: "cadena-norte", nombre: "Cadena Norte (ficticia)", colorAcento: "#ff7a3d" });
    expect(ctx.roles).toEqual(["admin_sede"]);
    expect(ctx.sedes).toEqual([{ id: SEDE_CENTRO, nombre: "Centro" }]);
    expect(ctx.persona).toMatchObject({ nombre: "Ana", email: "admin.centro1@ejemplo.test", esSuperadmin: false, tema: "oscuro" });
  });

  it("Jefe de Administradores: toda la cadena", async () => {
    const ctx = await cargarContextoDelPanel(await ingresar("jefe.norte@ejemplo.test"), "cadena-norte");
    expect(ctx.acceso === "ok" && ctx.roles).toEqual(["jefe_admin"]);
    expect(ctx.acceso === "ok" && ctx.sedes).toBe("todas");
  });

  it("Entrenador en dos sedes que además es socio: solo su rol de staff y sus dos sedes", async () => {
    const ctx = await cargarContextoDelPanel(await ingresar("entrenador.dos@ejemplo.test"), "cadena-norte");
    expect(ctx.acceso === "ok" && ctx.roles).toEqual(["entrenador"]);
    expect(ctx.acceso === "ok" && ctx.sedes).toEqual([
      { id: SEDE_CENTRO, nombre: "Centro" },
      { id: SEDE_NORTE, nombre: "Norte" },
    ]);
  });

  it.each([
    ["jefe.sur@ejemplo.test", "cadena-norte", "Administradora de otra cadena"],
    ["socio.centro@ejemplo.test", "cadena-norte", "Socio de la cadena"],
    ["superadmin@ejemplo.test", "cadena-norte", "Superadministrador sin membresía de staff"],
    ["admin.centro1@ejemplo.test", "cadena-que-no-existe", "Cadena inexistente"],
  ])("%s en %s → prohibido (%s)", async (email, slug) => {
    const supabase = await ingresar(email);
    expect(await cargarContextoDelPanel(supabase, slug)).toEqual({ acceso: "prohibido" });
    const { data } = await supabase.auth.getUser();
    expect(await tieneAccesoAlPanel(supabase, data.user?.id ?? "", slug)).toBe(false);
  });

  it("Membresía dada de baja → prohibido", async () => {
    const supabase = await ingresar(emailBaja);
    expect(await cargarContextoDelPanel(supabase, "cadena-norte")).toEqual({ acceso: "prohibido" });
    expect(await tieneAccesoAlPanel(supabase, idBaja, "cadena-norte")).toBe(false);
  });

  it("el proxy deja pasar al staff de la cadena", async () => {
    const supabase = await ingresar("entrenador.centro@ejemplo.test");
    const { data } = await supabase.auth.getUser();
    expect(await tieneAccesoAlPanel(supabase, data.user?.id ?? "", "cadena-norte")).toBe(true);
    expect(await tieneAccesoAlPanel(supabase, data.user?.id ?? "", "cadena-sur")).toBe(false);
  });
});

describe("Requirement: Cadena suspendida", () => {
  it("Jefe de una cadena suspendida: ve la marca, sin acceso a las secciones", async () => {
    const ctx = await cargarContextoDelPanel(await ingresar(emailDos), slugSuspendida);
    expect(ctx.acceso).toBe("suspendida");
    expect(ctx.acceso === "suspendida" && ctx.cadena).toMatchObject({ slug: slugSuspendida, colorAcento: "#4cc3ff" });
  });
});

describe("Requirement: Cadena activa", () => {
  it("cadenasDelStaff lista cada cadena con su rol, y no las de socio", async () => {
    const supabase = await ingresar(emailDos);
    const cadenas = await cadenasDelStaff(supabase, idDos);
    expect(cadenas.map((c) => [c.slug, c.roles])).toEqual([
      ["cadena-norte", ["entrenador"]],
      ["cadena-sur", ["admin_sede"]],
      [slugSuspendida, ["jefe_admin"]],
    ]);
    const ctx = await cargarContextoDelPanel(supabase, "cadena-sur");
    expect(ctx.acceso === "ok" && ctx.roles).toEqual(["admin_sede"]);
    expect(ctx.acceso === "ok" && ctx.cadenas.length).toBe(3);
  });

  it("un socio no es staff de ninguna cadena", async () => {
    const supabase = await ingresar("socio.dos.cadenas@ejemplo.test");
    const { data } = await supabase.auth.getUser();
    expect(await cadenasDelStaff(supabase, data.user?.id ?? "")).toEqual([]);
  });
});

describe("Requirement: Inicio según el rol", () => {
  it("Administradora de sede: los números de Centro, sin los de la sede Norte", async () => {
    const admin = await ingresar("admin.centro1@ejemplo.test");
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const ctxAdmin = await cargarContextoDelPanel(admin, "cadena-norte");
    const ctxJefe = await cargarContextoDelPanel(jefe, "cadena-norte");
    if (ctxAdmin.acceso !== "ok" || ctxJefe.acceso !== "ok") throw new Error("sin acceso");
    const deAdmin = await resumenDeInicio(admin, ctxAdmin);
    const deJefe = await resumenDeInicio(jefe, ctxJefe);
    if (deAdmin.tipo !== "admin" || deJefe.tipo !== "admin") throw new Error("tipo inesperado");
    expect(deAdmin.sedes).toBe(1);
    expect(deJefe.sedes).toBe(2); // Centro y Norte; la sede cerrada no cuenta
    // La socia de la sede Norte (seed) la cuenta el jefe y no la admin de Centro.
    expect(deJefe.socios).toBeGreaterThan(deAdmin.socios);
    expect(deAdmin.staff).toBeGreaterThanOrEqual(4); // Ana, Andrés, Ezequiel y Elena (más los de esta corrida)
    expect(deJefe.staff).toBeGreaterThan(deAdmin.staff); // Julián y Alicia no son de Centro
  });

  it("Entrenadora: cuenta solo a los socios que le comparten su progreso", async () => {
    const entrenadora = await ingresar("entrenador.centro@ejemplo.test");
    const ctx = await cargarContextoDelPanel(entrenadora, "cadena-norte");
    if (ctx.acceso !== "ok") throw new Error("sin acceso");
    const antes = await resumenDeInicio(entrenadora, ctx);
    const socio = await ingresar("socio.centro@ejemplo.test");
    sinError(await socio.rpc("otorgar_consentimiento", { p_gimnasio: NORTE, p_tipo: "compartir_entrenador", p_version: "test-c35" }));
    try {
      const despues = await resumenDeInicio(entrenadora, ctx);
      if (antes.tipo !== "entrenador" || despues.tipo !== "entrenador") throw new Error("tipo inesperado");
      expect(despues.sociosQueComparten).toBe(antes.sociosQueComparten + 1);
    } finally {
      sinError(await socio.rpc("retirar_consentimiento", { p_gimnasio: NORTE, p_tipo: "compartir_entrenador" }));
    }
  });

  it("Sin datos de alimentación: el resumen solo trae conteos", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const ctx = await cargarContextoDelPanel(jefe, "cadena-norte");
    if (ctx.acceso !== "ok") throw new Error("sin acceso");
    const resumen = await resumenDeInicio(jefe, ctx);
    expect(Object.keys(resumen).sort()).toEqual(["sedes", "socios", "staff", "tipo"]);
    expect(JSON.stringify(resumen)).not.toMatch(/kcal|comida|macro|meta|alimento/i);
  });
});
