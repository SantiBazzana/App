import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { configurarEnviador } from "@/lib/mails-config";
import { crearCuentaSinContrasena } from "@/lib/supabase/cuenta-jefe";
import * as plataforma from "./servicio";
import type { Contexto, Respuesta } from "./servicio";

/**
 * C-08 (tarea 3.9): las operaciones del panel de plataforma contra la Supabase local real y su Mailpit,
 * sin mocks (regla dura 8). Usa los usuarios ficticios del seed (`supabase/seed.sql`).
 *
 *   pnpm --filter web test:integracion
 *
 * Variables (con valores locales por defecto): SUPABASE_URL_LOCAL, SUPABASE_CLAVE_PUBLICA_LOCAL, MAILPIT_URL.
 * La service role local NO va en el código: SUPABASE_SERVICE_ROLE_KEY (sale de `supabase status -o env`).
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const CONTRASENA_SEED = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SEDE_CENTRO = "c0000000-0000-4000-8000-000000000001";
const INVITACION_CENTRO = "e0000000-0000-4000-8000-000000000001";
const SITIO = "http://sitio.ejemplo.test";
const corrida = Date.now().toString(36);

type Cliente = ReturnType<typeof createClient<Database>>;
const nuevoCliente = (): Cliente =>
  createClient<Database>(URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });

const admin = () => {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  return createClient<Database>(URL, CLAVE_SERVICIO, { auth: { persistSession: false, autoRefreshToken: false } });
};

async function ingresar(email: string): Promise<Cliente> {
  const cliente = nuevoCliente();
  const { error } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA_SEED });
  if (error) throw error;
  return cliente;
}

function contexto(supabase: Cliente): Contexto {
  return {
    supabase,
    enviador: () => configurarEnviador({ NODE_ENV: "development", MAILPIT_URL: MAILPIT }),
    crearUsuario: (datos) => {
      admin(); // Falla con un mensaje claro si falta la service role.
      return crearCuentaSinContrasena({ url: URL, claveServicio: CLAVE_SERVICIO }, datos);
    },
    sitioUrl: SITIO,
  };
}

interface MensajeMailpit {
  Subject: string;
  To: { Address: string }[];
}

async function mailsPara(email: string): Promise<MensajeMailpit[]> {
  const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
  const cuerpo: unknown = await r.json();
  if (typeof cuerpo === "object" && cuerpo !== null && "messages" in cuerpo && Array.isArray(cuerpo.messages)) {
    return cuerpo.messages as MensajeMailpit[];
  }
  return [];
}

function valor<T>(r: Respuesta<T>): T {
  if (!r.ok) throw new Error(`Se esperaba éxito y vino ${r.estado} ${r.error}`);
  return r.valor;
}

const csv = (filas: string[]) => ["nombre;email;sede", ...filas].join("\r\n");

describe("Requirement: Acceso exclusivo del superadministrador — cada acción responde 403", () => {
  const prohibido = { ok: false, estado: 403, error: "SIN_PERMISO" };
  const archivo = { nombre: "x.csv", texto: csv([`Ana;ana.${corrida}@ejemplo.test;Centro`]) };
  const acciones: [string, (c: Contexto) => Promise<Respuesta<unknown>>][] = [
    ["listar cadenas", (c) => plataforma.listarCadenas(c)],
    ["leer cadena", (c) => plataforma.leerCadena(c, NORTE)],
    ["crear cadena", (c) => plataforma.crearCadena(c, { nombre: "X", slug: `x-${corrida}` })],
    ["suspender", (c) => plataforma.cambiarEstadoCadena(c, NORTE, "suspendido")],
    ["cambiar IA", (c) => plataforma.cambiarIa(c, NORTE, true)],
    ["dar de baja", (c) => plataforma.darDeBajaCadena(c, NORTE, "cadena-norte")],
    ["reactivar", (c) => plataforma.reactivarCadena(c, NORTE)],
    ["listar ejercicios globales", (c) => plataforma.listarEjerciciosGlobales(c)],
    ["leer ejercicio global", (c) => plataforma.leerEjercicioGlobal(c, "00000000-0000-4000-8000-000000000000")],
    ["guardar ejercicio global", (c) => plataforma.guardarEjercicioGlobal(c, null, { nombre: "X", equipamiento: "barra", musculoPrimario: "pecho", tipo: "peso_reps" })],
    ["borrar ejercicio global", (c) => plataforma.borrarEjercicioGlobal(c, "00000000-0000-4000-8000-000000000000")],
    ["listar alimentos globales", (c) => plataforma.listarAlimentosGlobales(c)],
    ["leer alimento global", (c) => plataforma.leerAlimentoGlobal(c, "00000000-0000-4000-8000-000000000000")],
    ["guardar alimento global", (c) => plataforma.guardarAlimentoGlobal(c, null, { nombre: "X", categoria: "otros", kcal: 1, proteinas: 1, carbohidratos: 1, grasas: 1 })],
    ["verificar alimento global", (c) => plataforma.verificarAlimentoGlobal(c, "00000000-0000-4000-8000-000000000000", true)],
    ["borrar alimento global", (c) => plataforma.borrarAlimentoGlobal(c, "00000000-0000-4000-8000-000000000000")],
    ["métricas de códigos de barras", (c) => plataforma.metricasDeCodigoBarras(c)],
    ["códigos de barras pendientes", (c) => plataforma.codigosPendientes(c)],
    ["totales de consentimientos", (c) => plataforma.resumenDeConsentimientos(c, null)],
    ["consentimientos de una persona", (c) => plataforma.consentimientosDe(c, "socio.centro@ejemplo.test")],
    ["módulo de máquinas", (c) => plataforma.cambiarModuloMaquinas(c, NORTE, false)],
    ["actualizar marca", (c) => plataforma.actualizarMarca(c, NORTE, { nombre: "N", nombreApp: "", colorAcento: "#112233" }, { archivo: null, quitar: false })],
    ["listar sedes", (c) => plataforma.listarSedes(c, NORTE)],
    ["crear sede", (c) => plataforma.crearSede(c, NORTE, { nombre: "Otra", direccion: "" })],
    ["cerrar sede", (c) => plataforma.cerrarSede(c, SEDE_CENTRO)],
    ["reabrir sede", (c) => plataforma.reabrirSede(c, SEDE_CENTRO)],
    ["listar jefes", (c) => plataforma.listarJefes(c, NORTE)],
    ["sumar jefe", (c) => plataforma.sumarJefe(c, NORTE, { nombre: "J", apellido: "J", email: `j.${corrida}@ejemplo.test` })],
    ["reenviar mail al jefe", (c) => plataforma.reenviarMailJefe(c, NORTE, "00000000-0000-4000-8000-000000000000")],
    ["baja de jefe", (c) => plataforma.bajaJefe(c, NORTE, "00000000-0000-4000-8000-000000000000")],
    ["listar invitaciones", (c) => plataforma.listarInvitaciones(c, NORTE)],
    ["leer invitación", (c) => plataforma.leerInvitacion(c, INVITACION_CENTRO)],
    ["crear invitación", (c) => plataforma.crearInvitacion(c, NORTE, { rol: "socio", sedeId: SEDE_CENTRO, usos: 1, dias: 30 })],
    ["revocar invitación", (c) => plataforma.revocarInvitacion(c, INVITACION_CENTRO)],
    ["revisar alta masiva", (c) => plataforma.revisarAltaMasiva(c, NORTE, archivo)],
    ["confirmar alta masiva", (c) => plataforma.confirmarAltaMasiva(c, NORTE, archivo)],
    ["reenviar invitaciones", (c) => plataforma.reenviarInvitaciones(c, NORTE, [INVITACION_CENTRO])],
    ["listar lotes", (c) => plataforma.listarLotes(c, NORTE)],
    ["personas de un lote", (c) => plataforma.personasDeLote(c, "00000000-0000-4000-8000-000000000000")],
    ["ver el registro", (c) => plataforma.leerRegistro(c)],
  ];

  it.each(["jefe.norte@ejemplo.test", "admin.centro1@ejemplo.test", "entrenador.dos@ejemplo.test", "socio.centro@ejemplo.test"])(
    "%s recibe 403 SIN_PERMISO en todas",
    async (email) => {
      const c = contexto(await ingresar(email));
      for (const [nombre, accion] of acciones) {
        expect([nombre, await accion(c)]).toEqual([nombre, prohibido]);
      }
    },
  );

  it("sin sesión también es 403", async () => {
    const c = contexto(nuevoCliente());
    for (const [nombre, accion] of acciones) {
      expect([nombre, await accion(c)]).toEqual([nombre, prohibido]);
    }
  });

  it("el Jefe no logró cambiar nada", async () => {
    const c = contexto(await ingresar("superadmin@ejemplo.test"));
    const cadena = valor(await plataforma.leerCadena(c, NORTE));
    expect(cadena.gimnasio.estado).toBe("activo");
    const sedes = valor(await plataforma.listarSedes(c, NORTE));
    expect(sedes.find((s) => s.id === SEDE_CENTRO)?.estado).toBe("activa");
    expect(sedes.some((s) => s.nombre === "Otra")).toBe(false);
  });
});

describe("Alta de un cliente de punta a punta (como superadmin)", () => {
  let c: Contexto;
  let cadenaId = "";
  let sedeId = "";
  const slug = `prueba-${corrida}`;
  const emailJefe = `jefa.${corrida}@ejemplo.test`;

  beforeAll(async () => {
    c = contexto(await ingresar("superadmin@ejemplo.test"));
  });
  afterAll(async () => {
    await c.supabase.auth.signOut();
  });

  it("crea la cadena (sin IA por defecto); el slug repetido da 409", async () => {
    cadenaId = valor(await plataforma.crearCadena(c, { nombre: `Cadena Prueba ${corrida}`, slug }));
    expect(await plataforma.crearCadena(c, { nombre: "Otra", slug })).toEqual({ ok: false, estado: 409, error: "SLUG_EN_USO" });
    expect(await plataforma.crearCadena(c, { nombre: "Otra", slug: "Con Espacios" })).toEqual({
      ok: false,
      estado: 400,
      error: "SLUG_INVALIDO",
    });
    const cadenas = valor(await plataforma.listarCadenas(c));
    expect(cadenas.find((x) => x.id === cadenaId)).toMatchObject({ slug, estado: "activo", ia_habilitada: false, sedes: 0, jefes: [] });
  });

  it("carga la marca con un logo PNG; un SVG se rechaza", async () => {
    const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], { type: "image/png" });
    valor(await plataforma.actualizarMarca(c, cadenaId, { nombre: `Cadena Prueba ${corrida}`, nombreApp: "Prueba Fit", colorAcento: "#FF7A1A" }, { archivo: png, quitar: false }));
    const cadena = valor(await plataforma.leerCadena(c, cadenaId));
    expect(cadena.gimnasio).toMatchObject({ nombre_app: "Prueba Fit", color_acento: "#ff7a1a" });
    expect(cadena.gimnasio.logo_path).toMatch(new RegExp(`^${cadenaId}/logo-\\d+\\.png$`));
    expect(cadena.logoUrl).toContain("/storage/v1/object/public/marcas/");

    const svg = new Blob(["<svg/>"], { type: "image/svg+xml" });
    expect(await plataforma.actualizarMarca(c, cadenaId, { nombre: "X", nombreApp: "", colorAcento: "#ff7a1a" }, { archivo: svg, quitar: false })).toEqual({
      ok: false,
      estado: 400,
      error: "LOGO_INVALIDO",
    });
  });

  it("agrega una sede, la cierra y la reabre", async () => {
    sedeId = valor(await plataforma.crearSede(c, cadenaId, { nombre: "Centro", direccion: "Calle Ficticia 1" }));
    valor(await plataforma.cerrarSede(c, sedeId));
    expect(await plataforma.crearInvitacion(c, cadenaId, { rol: "socio", sedeId, usos: 10, dias: 30 })).toEqual({
      ok: false,
      estado: 409,
      error: "SEDE_CERRADA",
    });
    valor(await plataforma.reabrirSede(c, sedeId));
    const sedes = valor(await plataforma.listarSedes(c, cadenaId));
    expect(sedes).toEqual([expect.objectContaining({ id: sedeId, estado: "activa", direccion: "Calle Ficticia 1" })]);
  });

  it("suma un Jefe nuevo: crea la cuenta sin contraseña y le llega el mail con la marca", async () => {
    const r = valor(await plataforma.sumarJefe(c, cadenaId, { nombre: "Jimena", apellido: "Prueba", email: emailJefe.toUpperCase() }));
    expect(r).toMatchObject({ cuentaNueva: true, mailEnviado: true });
    const jefes = valor(await plataforma.listarJefes(c, cadenaId));
    expect(jefes).toEqual([{ usuario_id: r.usuarioId, nombre: "Jimena", apellido: "Prueba", email: emailJefe, con_contrasena: false }]);
    const mails = await mailsPara(emailJefe);
    expect(mails.map((m) => m.Subject)).toContain(`Ya sos Jefe de Administradores de Cadena Prueba ${corrida}`);

    expect(await plataforma.sumarJefe(c, cadenaId, { nombre: "Jimena", apellido: "Prueba", email: emailJefe })).toEqual({
      ok: false,
      estado: 409,
      error: "MEMBRESIA_EXISTENTE",
    });
    expect(await plataforma.bajaJefe(c, cadenaId, r.usuarioId)).toEqual({ ok: false, estado: 409, error: "ULTIMO_JEFE_ADMIN" });
  });

  it("si el proveedor rechaza el mail, sumar y reenviar devuelven su motivo", async () => {
    const MOTIVO = "The domain gmail.com is not verified";
    const rechaza: Contexto = {
      ...c,
      enviador: () => ({ ok: true, valor: { enviar: async (mails) => mails.map(() => ({ ok: false, error: MOTIVO })) } }),
    };
    const email = `jefa.rechazada.${corrida}@ejemplo.test`;
    const r = valor(await plataforma.sumarJefe(rechaza, cadenaId, { nombre: "Rita", apellido: "Prueba", email }));
    expect(r).toMatchObject({ mailEnviado: false, errorMail: MOTIVO });

    expect(await plataforma.reenviarMailJefe(rechaza, cadenaId, r.usuarioId)).toEqual({
      ok: false,
      estado: 500,
      error: "MAIL_RECHAZADO",
      detalle: MOTIVO,
    });
    valor(await plataforma.bajaJefe(c, cadenaId, r.usuarioId));
  });

  it("crea una invitación para el QR y la revoca", async () => {
    const inv = valor(await plataforma.crearInvitacion(c, cadenaId, { rol: "socio", sedeId, usos: "100", dias: "30" }));
    expect(inv.codigo).toMatch(/^[A-Z0-9]{8}$/);
    const lista = valor(await plataforma.listarInvitaciones(c, cadenaId));
    expect(lista[0]).toMatchObject({ id: inv.id, rol: "socio", sede: "Centro", usosMax: 100, estado: "vigente" });
    valor(await plataforma.revocarInvitacion(c, inv.id));
    expect(valor(await plataforma.listarInvitaciones(c, cadenaId))[0]?.estado).toBe("revocada");
  });

  it("suspende y reactiva la cadena; todo queda en el registro", async () => {
    valor(await plataforma.cambiarEstadoCadena(c, cadenaId, "suspendido"));
    valor(await plataforma.cambiarEstadoCadena(c, cadenaId, "activo"));
    const registro = valor(await plataforma.leerRegistro(c, cadenaId));
    expect(registro.map((a) => a.accion).reverse()).toEqual([
      "crear_cadena",
      "actualizar_marca",
      "crear_sede",
      "cerrar_sede",
      "reabrir_sede",
      "alta_jefe_admin",
      "alta_jefe_admin",
      "baja_jefe_admin",
      "crear_invitacion",
      "revocar_invitacion",
      "cambiar_estado_cadena",
      "cambiar_estado_cadena",
    ]);
    expect(registro.every((a) => a.actor === "superadmin@ejemplo.test")).toBe(true);
  });

  it("C-38: enciende y apaga el módulo de máquinas; queda en el registro", async () => {
    valor(await plataforma.cambiarModuloMaquinas(c, cadenaId, true));
    expect(valor(await plataforma.leerCadena(c, cadenaId)).gimnasio.modulo_qr_maquinas).toBe(true);
    valor(await plataforma.cambiarModuloMaquinas(c, cadenaId, false));
    expect(valor(await plataforma.leerCadena(c, cadenaId)).gimnasio.modulo_qr_maquinas).toBe(false);
    const registro = valor(await plataforma.leerRegistro(c, cadenaId));
    expect(registro.slice(0, 2).map((a) => a.accion)).toEqual(["modulo_maquinas", "modulo_maquinas"]);
  });

  it("C-44: enciende y apaga la IA; queda en el registro", async () => {
    valor(await plataforma.cambiarIa(c, cadenaId, true));
    expect(valor(await plataforma.leerCadena(c, cadenaId)).gimnasio.ia_habilitada).toBe(true);
    valor(await plataforma.cambiarIa(c, cadenaId, false));
    expect(valor(await plataforma.leerCadena(c, cadenaId)).gimnasio.ia_habilitada).toBe(false);
    expect(valor(await plataforma.leerRegistro(c, cadenaId)).slice(0, 2).map((a) => a.accion)).toEqual(["cambiar_ia", "cambiar_ia"]);
  });

  it("C-44: la baja pide el identificador, no borra nada y se revierte", async () => {
    expect(await plataforma.darDeBajaCadena(c, cadenaId, "otra-cosa")).toEqual({ ok: false, estado: 400, error: "CONFIRMACION_INVALIDA" });
    valor(await plataforma.darDeBajaCadena(c, cadenaId, slug));
    expect(valor(await plataforma.leerCadena(c, cadenaId)).gimnasio.estado).toBe("baja");
    expect(valor(await plataforma.listarSedes(c, cadenaId))).toHaveLength(1);
    expect(await plataforma.cambiarEstadoCadena(c, cadenaId, "activo")).toEqual({ ok: false, estado: 400, error: "ESTADO_INVALIDO" });
    valor(await plataforma.reactivarCadena(c, cadenaId));
    expect(valor(await plataforma.leerCadena(c, cadenaId)).gimnasio.estado).toBe("activo");
    expect(await plataforma.reactivarCadena(c, cadenaId)).toEqual({ ok: false, estado: 400, error: "ESTADO_INVALIDO" });
  });

  it("C-44: crea, edita y borra un ejercicio global", async () => {
    const datos = { nombre: `Remo de prueba ${corrida}`, equipamiento: "barra", musculoPrimario: "dorsales", musculosSecundarios: ["biceps"], tipo: "peso_reps" };
    const id = valor(await plataforma.guardarEjercicioGlobal(c, null, datos));
    expect(await plataforma.guardarEjercicioGlobal(c, null, datos)).toEqual({ ok: false, estado: 409, error: "NOMBRE_EN_USO" });
    const lista = valor(await plataforma.listarEjerciciosGlobales(c, { busqueda: `remo de prueba ${corrida}` }));
    expect(lista.filas).toEqual([expect.objectContaining({ id, ambito: "global", editado_en_plataforma: true })]);
    valor(await plataforma.guardarEjercicioGlobal(c, id, { ...datos, nombre: `Remo en T de prueba ${corrida}`, instrucciones: "Torso inclinado." }));
    expect(valor(await plataforma.leerEjercicioGlobal(c, id))).toMatchObject({ nombre: `Remo en T de prueba ${corrida}`, instrucciones: "Torso inclinado." });
    valor(await plataforma.borrarEjercicioGlobal(c, id));
    expect(valor(await plataforma.listarEjerciciosGlobales(c, { busqueda: `de prueba ${corrida}` })).filas).toEqual([]);
    expect(valor(await plataforma.listarEjerciciosGlobales(c, { busqueda: `de prueba ${corrida}`, conBorrados: true })).filas).toHaveLength(1);
    expect(await plataforma.guardarEjercicioGlobal(c, null, { ...datos, nombre: "Raro", musculosSecundarios: ["dorsales"] })).toEqual({
      ok: false,
      estado: 400,
      error: "DATOS_INVALIDOS",
    });
  });

  it("C-44: crea, verifica y borra un alimento global con sus porciones", async () => {
    const nombre = `Milanesa de prueba ${corrida}`;
    const datos = { nombre, categoria: "carnes", kcal: 262, proteinas: 19, carbohidratos: 14, grasas: 15, porciones: [{ nombre: "1 milanesa", gramos: 120 }] };
    const id = valor(await plataforma.guardarAlimentoGlobal(c, null, datos));
    let leido = valor(await plataforma.leerAlimentoGlobal(c, id));
    expect(leido.alimento).toMatchObject({ fuente: "plataforma", verificado: false, editado_en_plataforma: true });
    expect(leido.porciones.map((p) => [p.nombre, p.gramos])).toEqual([["1 milanesa", 120]]);
    expect(await plataforma.guardarAlimentoGlobal(c, id, { ...datos, kcal: 1200 })).toEqual({ ok: false, estado: 400, error: "DATOS_INVALIDOS" });
    valor(await plataforma.guardarAlimentoGlobal(c, id, { ...datos, kcal: 270, porciones: [...datos.porciones, { nombre: "1 grande", gramos: 180 }] }));
    valor(await plataforma.verificarAlimentoGlobal(c, id, true));
    leido = valor(await plataforma.leerAlimentoGlobal(c, id));
    expect(leido.alimento).toMatchObject({ kcal_100g: 270, verificado: true });
    expect(leido.porciones).toHaveLength(2);
    expect(valor(await plataforma.listarAlimentosGlobales(c, { busqueda: nombre, verificado: true })).filas).toHaveLength(1);
    valor(await plataforma.borrarAlimentoGlobal(c, id));
    expect(valor(await plataforma.listarAlimentosGlobales(c, { busqueda: nombre })).filas).toEqual([]);
  });

  it("C-45: alimento global con código de barras, sin repetir; métricas y códigos pendientes", async () => {
    const nombre = `Crema de prueba ${corrida}`;
    const codigo = "7790742014122";
    const datos = { nombre, categoria: "lacteos", kcal: 340, proteinas: 2, carbohidratos: 3, grasas: 36, codigoBarras: codigo };
    const id = valor(await plataforma.guardarAlimentoGlobal(c, null, datos));
    expect(valor(await plataforma.leerAlimentoGlobal(c, id)).alimento).toMatchObject({ codigo_barras: codigo, fuente: "plataforma" });
    expect(await plataforma.guardarAlimentoGlobal(c, id, { ...datos, codigoBarras: "7790742014123" })).toEqual({ ok: false, estado: 400, error: "DATOS_INVALIDOS" });
    valor(await plataforma.guardarAlimentoGlobal(c, id, { ...datos, codigoBarras: "" }));
    expect(valor(await plataforma.leerAlimentoGlobal(c, id)).alimento.codigo_barras).toBeNull();
    expect(valor(await plataforma.metricasDeCodigoBarras(c))).toBeInstanceOf(Array);
    expect(valor(await plataforma.codigosPendientes(c))).toBeInstanceOf(Array);
    valor(await plataforma.borrarAlimentoGlobal(c, id));
  });

  it("C-44: consentimientos: totales y búsqueda por email, que se registra sin el email", async () => {
    expect(valor(await plataforma.resumenDeConsentimientos(c, null))).toBeInstanceOf(Array);
    expect(await plataforma.consentimientosDe(c, "no-es-un-email")).toEqual({ ok: false, estado: 400, error: "DATOS_INVALIDOS" });
    const sinCuenta = valor(await plataforma.consentimientosDe(c, `nadie.${corrida}@ejemplo.test`));
    expect(sinCuenta).toEqual([]);
    const registro = valor(await plataforma.leerRegistro(c));
    expect(registro[0]).toMatchObject({ accion: "consultar_consentimientos" });
    expect(JSON.stringify(registro[0])).not.toContain("nadie");
  });

  describe("Alta masiva por CSV", () => {
    const emails = ["ana", "bruno", "carla"].map((n) => `${n}.${corrida}@ejemplo.test`);
    let loteId = "";

    it("revisa sin crear nada: 3 listas y 1 con error", async () => {
      const archivo = {
        nombre: "socios.csv",
        texto: csv([`Ana Ejemplo;${emails[0]};Centro`, `Bruno Ficticio;${emails[1]};centro`, `Carla Demo;${emails[2]};Centro`, `Sin Email;mal@;Centro`]),
      };
      const reporte = valor(await plataforma.revisarAltaMasiva(c, cadenaId, archivo));
      expect(reporte.conteo).toEqual({ listas: 3, conError: 1, yaSocios: 0, yaInvitadas: 0 });
      expect(reporte.salteadas).toEqual([expect.objectContaining({ linea: 5, motivo: "EMAIL_INVALIDO" })]);
      expect(valor(await plataforma.listarLotes(c, cadenaId))).toEqual([]);

      const confirmado = valor(await plataforma.confirmarAltaMasiva(c, cadenaId, archivo));
      expect(confirmado).toMatchObject({ invitadas: 3, enviados: 3, conError: 0, sinEnviar: 0 });
      loteId = confirmado.loteId;
      for (const email of emails) {
        expect((await mailsPara(email)).map((m) => m.Subject)).toContain(`Cadena Prueba ${corrida} te invita a Prueba Fit`);
      }
      const segunda = valor(await plataforma.revisarAltaMasiva(c, cadenaId, archivo));
      expect(segunda.conteo).toMatchObject({ listas: 0, yaInvitadas: 3 });
    });

    it("una persona del lote se registra con su email y el avance la cuenta como sumada", async () => {
      const email = emails[0] ?? "";
      const { error } = await admin().auth.admin.createUser({ email, password: CONTRASENA_SEED, email_confirm: true });
      expect(error).toBeNull();
      const socia = await ingresar(email);
      expect((await socia.rpc("canjear_invitaciones_por_email", { p_slug: slug })).data).toBe(1);

      const personas = valor(await plataforma.personasDeLote(c, loteId));
      expect(personas.map((p) => [p.email, p.estado])).toEqual([
        [emails[0], "sumada"],
        [emails[1], "pendiente"],
        [emails[2], "pendiente"],
      ]);
      const [lote] = valor(await plataforma.listarLotes(c, cadenaId));
      expect(lote).toMatchObject({ id: loteId, invitadas: 3, sumadas: 1, filas_con_error: 1, creado_por: "superadmin@ejemplo.test" });
    });

    it("reenviar: no a la sumada ni a quien recibió un mail hace menos de 10 minutos", async () => {
      const ids = valor(await plataforma.personasDeLote(c, loteId)).map((p) => p.id);
      expect(valor(await plataforma.reenviarInvitaciones(c, cadenaId, ids))).toEqual({ enviados: 0, conError: 0, sinEnviar: 0 });
    });
  });
});
