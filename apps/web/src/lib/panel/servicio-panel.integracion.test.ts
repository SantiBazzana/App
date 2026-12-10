import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { describe, expect, it } from "vitest";
import { configurarEnviador } from "@/lib/mails-config";
import { crearCuentaSinContrasena } from "@/lib/supabase/cuenta-jefe";
import { intentar, revisarAlta } from "@/lib/invitaciones/nucleo";
import * as equipo from "./equipo";
import * as sedes from "./sedes";
import * as socios from "./socios";

/**
 * C-36 (tarea 2.2): el servicio del panel del gimnasio contra la Supabase local real y su Mailpit, por
 * rol y sin mocks (regla dura 8). Usa los usuarios ficticios del seed.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const CONTRASENA_SEED = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SEDE_CENTRO = "c0000000-0000-4000-8000-000000000001";
const SEDE_NORTE = "c0000000-0000-4000-8000-000000000002";
const SITIO = "http://sitio.ejemplo.test";
const corrida = Date.now().toString(36);

type Cliente = ReturnType<typeof createClient<Database>>;
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

const admin = () => {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  return createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);
};

async function ingresar(email: string): Promise<Cliente> {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA_SEED });
  if (error) throw error;
  return cliente;
}

function base(supabase: Cliente): equipo.BaseDelEquipo {
  return {
    supabase,
    enviador: () => configurarEnviador({ NODE_ENV: "development", MAILPIT_URL: MAILPIT }),
    sitioUrl: SITIO,
    crearUsuario: (datos) => {
      admin();
      return crearCuentaSinContrasena({ url: URL, claveServicio: CLAVE_SERVICIO }, datos);
    },
  };
}

async function asuntosPara(email: string): Promise<string[]> {
  const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const cuerpo: unknown = await r.json();
  if (typeof cuerpo === "object" && cuerpo !== null && "messages" in cuerpo && Array.isArray(cuerpo.messages)) {
    return cuerpo.messages.map((m: { Subject: string }) => m.Subject);
  }
  return [];
}

const FILTROS = socios.filtrosDeSocios({});

describe("Socios (C-36)", () => {
  it("la admin de Centro ve los socios de su sede con email; la entrenadora no", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const { filas, total } = await socios.listarSocios(ana, NORTE, FILTROS);
    expect(total).toBeGreaterThan(0);
    expect(filas.every((s) => s.sedes.some((x) => x.id === SEDE_CENTRO))).toBe(true);
    expect(filas.some((s) => s.email === "socio.centro@ejemplo.test")).toBe(true);
    expect(filas.some((s) => s.email === "socio.norte@ejemplo.test")).toBe(false);

    const elena = await ingresar("entrenador.centro@ejemplo.test");
    const r = await intentar(() => socios.listarSocios(elena, NORTE, FILTROS));
    expect(r).toMatchObject({ ok: false, error: "SIN_PERMISO", estado: 403 });
    // Su vista: solo nombre y sedes, nunca el email.
    const propios = await socios.sociosDelEntrenador(elena, NORTE, "");
    expect(propios.every((s) => !("email" in s))).toBe(true);
  });

  it("invitar por email manda el mail, figura en Invitaciones y se puede revocar", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const email = `invitada.${corrida}@ejemplo.test`;
    const r = await socios.invitarPorEmail(base(ana), NORTE, { nombre: "Camila Prueba", email, sedeId: SEDE_CENTRO });
    expect(r).toMatchObject({ enviados: 1, conError: 0 });
    expect(await asuntosPara(email)).toHaveLength(1);

    const pendientes = await socios.invitacionesPendientes(ana, NORTE);
    const fila = pendientes.find((i) => i.id === r.id);
    expect(fila).toMatchObject({ nombre: "Camila Prueba", email, sede: "Centro", estado: "pendiente", origen: { tipo: "email" } });

    await socios.revocar(ana, r.id);
    expect((await socios.invitacionesPendientes(ana, NORTE)).some((i) => i.id === r.id)).toBe(false);
  });

  it("la admin de Centro no invita en Norte; el enlace de un uso sale con su URL", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const fuera = await intentar(() => socios.crearEnlace(base(ana), NORTE, SEDE_NORTE));
    expect(fuera).toMatchObject({ ok: false, estado: 403 });

    const enlace = await socios.crearEnlace(base(ana), NORTE, SEDE_CENTRO);
    expect(enlace.url).toBe(`${SITIO}/invitacion/${enlace.codigo}`);
    expect((await socios.invitacionesPendientes(ana, NORTE)).find((i) => i.id === enlace.id)?.origen).toEqual({ tipo: "enlace" });
    await socios.revocar(ana, enlace.id);
  });

  it("código de mostrador: abrir, leer, renovar y cerrar", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const abierto = await socios.abrirMostrador(ana, SEDE_CENTRO);
    expect(await socios.estadoDelMostrador(ana, abierto.id)).toMatchObject({ codigo: abierto.codigo, sedeId: SEDE_CENTRO, usos: 0 });
    expect(new Date(await socios.renovarMostrador(ana, abierto.id)).getTime()).toBeGreaterThan(Date.now());
    // No aparece entre las invitaciones de socios.
    expect((await socios.invitacionesPendientes(ana, NORTE)).some((i) => i.id === abierto.id)).toBe(false);
    await socios.cerrarMostrador(ana, abierto.id);
    expect(await socios.estadoDelMostrador(ana, abierto.id)).toBeNull();
  });

  it("dar de baja conserva a la persona en la lista de bajas", async () => {
    // Un socio nuevo de Centro, creado con la service role solo para esta prueba.
    const sr = admin();
    const email = `baja.${corrida}@ejemplo.test`;
    const creado = await sr.auth.admin.createUser({ email, password: CONTRASENA_SEED, email_confirm: true, user_metadata: { nombre: "Lucía", apellido: "Ejemplo" } });
    if (creado.error || !creado.data.user) throw creado.error ?? new Error("sin usuario");
    const m = await sr.from("membresia").insert({ usuario_id: creado.data.user.id, gimnasio_id: NORTE, rol: "socio" }).select("id").single();
    if (m.error) throw m.error;
    const ms = await sr.from("membresia_sede").insert({ membresia_id: m.data.id, sede_id: SEDE_CENTRO, origen: "elegida" });
    if (ms.error) throw ms.error;

    const ana = await ingresar("admin.centro1@ejemplo.test");
    await socios.darDeBaja(ana, m.data.id);
    const bajas = await socios.listarSocios(ana, NORTE, { ...FILTROS, estado: "baja", busqueda: email });
    expect(bajas.filas).toHaveLength(1);
    expect(bajas.filas[0]).toMatchObject({ estado: "baja", email });
    const otra = await intentar(() => socios.darDeBaja(ana, m.data.id));
    expect(otra).toMatchObject({ ok: false, error: "YA_ESTA_DE_BAJA" });
  });

  it("alta masiva de la admin: una fila de Norte queda fuera de su alcance", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const csv = `nombre,email,sede\nCamila,camila.${corrida}@ejemplo.test,Centro\nPablo,pablo.${corrida}@ejemplo.test,Norte\n`;
    const reporte = await revisarAlta(ana, NORTE, { nombre: "socios.csv", texto: csv }, [SEDE_CENTRO]);
    expect(reporte.conteo).toMatchObject({ listas: 1, conError: 1 });
    expect(reporte.salteadas[0]).toMatchObject({ sede: "Norte", motivo: "SEDE_FUERA_DE_ALCANCE" });
  });
});

describe("Equipo (C-36)", () => {
  it("el jefe suma a una entrenadora sin cuenta: se crea la cuenta, sale el mail y figura sin contraseña", async () => {
    const julian = await ingresar("jefe.norte@ejemplo.test");
    const email = `entrenadora.${corrida}@ejemplo.test`;
    const r = await equipo.sumarAlEquipo(base(julian), NORTE, { nombre: "Laura Prueba", email, rol: "entrenador", sedeId: SEDE_CENTRO });
    expect(r).toMatchObject({ cuentaNueva: true, mailEnviado: true });
    expect(await asuntosPara(email)).toContain("Te sumaron al equipo de Cadena Norte");

    const persona = await equipo.personaDelEquipo(julian, NORTE, r.usuarioId);
    expect(persona).toMatchObject({ nombre: "Laura Prueba", rol: "entrenador", conContrasena: false, sedes: [{ id: SEDE_CENTRO, nombre: "Centro" }] });

    await equipo.sumarASede(julian, "entrenador", r.usuarioId, SEDE_NORTE);
    expect((await equipo.personaDelEquipo(julian, NORTE, r.usuarioId))?.sedes).toHaveLength(2);
    await equipo.quitarDeSede(julian, "entrenador", r.usuarioId, SEDE_NORTE);
    expect((await equipo.personaDelEquipo(julian, NORTE, r.usuarioId))?.sedes).toHaveLength(1);
  });

  it("la admin de sede no suma admins y no crea cuentas si no puede", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const email = `admin.${corrida}@ejemplo.test`;
    const r = await intentar(() => equipo.sumarAlEquipo(base(ana), NORTE, { nombre: "Otro Admin", email, rol: "admin_sede", sedeId: SEDE_CENTRO }));
    expect(r).toMatchObject({ ok: false, error: "SIN_PERMISO" });
    const existe = await admin().rpc("admin_plataforma_usuario_por_email", { p_email: email });
    expect(existe.data ?? null).toBeFalsy();
  });
});

describe("Sedes (C-36)", () => {
  it("el jefe ve todas con conteos; la admin edita la suya y no crea sedes", async () => {
    const julian = await ingresar("jefe.norte@ejemplo.test");
    const todas = await sedes.listarSedes(julian, NORTE);
    expect(todas.map((s) => s.nombre)).toEqual(expect.arrayContaining(["Centro", "Norte", "Vieja"]));

    const ana = await ingresar("admin.centro1@ejemplo.test");
    const centro = (await sedes.listarSedes(ana, NORTE)).find((s) => s.id === SEDE_CENTRO);
    if (!centro) throw new Error("sin Centro");
    expect(centro.editable).toBe(true);
    await sedes.editarSede(ana, NORTE, SEDE_CENTRO, { nombre: centro.nombre, direccion: `Calle Ficticia ${corrida}`, zonaHoraria: "America/Argentina/Buenos_Aires" });
    expect((await sedes.listarSedes(ana, NORTE)).find((s) => s.id === SEDE_CENTRO)?.direccion).toBe(`Calle Ficticia ${corrida}`);
    await sedes.editarSede(ana, NORTE, SEDE_CENTRO, { nombre: centro.nombre, direccion: centro.direccion ?? "", zonaHoraria: centro.zonaHoraria || "America/Argentina/Buenos_Aires" });

    expect(await intentar(() => sedes.editarSede(ana, NORTE, SEDE_NORTE, { nombre: "X", direccion: "", zonaHoraria: "America/Argentina/Buenos_Aires" }))).toMatchObject({
      ok: false,
      error: "SIN_PERMISO",
    });
    expect(await intentar(() => sedes.crearSede(ana, NORTE, { nombre: "Nueva", direccion: "", zonaHoraria: "America/Argentina/Buenos_Aires" }))).toMatchObject({
      ok: false,
      estado: 403,
    });
  });
});
