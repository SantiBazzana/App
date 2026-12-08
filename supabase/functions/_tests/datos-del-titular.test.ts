import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import {
  errorFuncionSchema,
  respuestaBorrarCuentaSchema,
  respuestaExportarDatosSchema,
} from "../../../packages/shared/src/datos-titular/esquemas";

/**
 * C-25 (tareas 2.2 y 2.3): las Edge Functions contra la Supabase local real, sin mocks (regla dura 8).
 *
 *   pnpm db:start && pnpm test:funciones
 *
 * Las personas que se borran se crean acá, con datos ficticios, para no tocar el seed.
 * La service role local NO va en el código: SUPABASE_SERVICE_ROLE_KEY (sale de `supabase status -o env`).
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const CONTRASENA = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SUR = "b0000000-0000-4000-8000-000000000002";
const corrida = Date.now().toString(36);
let numero = 0;

type Cliente = ReturnType<typeof createClient<Database>>;
const opcionesCliente = { auth: { persistSession: false, autoRefreshToken: false } };

function admin(): Cliente {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  return createClient<Database>(URL, CLAVE_SERVICIO, opcionesCliente);
}

/** SQL directo para lo que la API no deja simular (un ingreso viejo, un archivo de ayer). */
function sql(consulta: string): string {
  return execFileSync("docker", ["exec", CONTENEDOR_DB, "psql", "-U", "postgres", "-Atc", consulta], {
    encoding: "utf8",
  }).trim();
}

interface Persona {
  id: string;
  token: string;
}

const creadas: string[] = [];

async function ingresar(email: string): Promise<string> {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, opcionesCliente);
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (error) throw error;
  return data.session.access_token;
}

async function crearSocio(gimnasios: string[]): Promise<Persona> {
  numero += 1;
  const email = `titular.${corrida}.${numero}@ejemplo.test`;
  const { data, error } = await admin().auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true });
  if (error) throw error;
  creadas.push(data.user.id);
  for (const gimnasio of gimnasios) {
    const { error: errorMembresia } = await admin()
      .from("membresia")
      .insert({ usuario_id: data.user.id, gimnasio_id: gimnasio, rol: "socio" });
    if (errorMembresia) throw errorMembresia;
  }
  return { id: data.user.id, token: await ingresar(email) };
}

async function entrenamientoConFoto(persona: Persona, gimnasio: string): Promise<string> {
  const id = randomUUID();
  const ruta = `${persona.id}/${id}/foto.jpg`;
  const { error: errorFoto } = await admin()
    .storage.from("fotos-entreno")
    .upload(ruta, new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" }));
  if (errorFoto) throw errorFoto;
  const { error } = await admin().from("entrenamiento").insert({
    id,
    usuario_id: persona.id,
    gimnasio_id: gimnasio,
    dispositivo_id: "prueba",
    titulo: "Pecho ficticio",
    inicio: new Date(Date.now() - 3_600_000).toISOString(),
    fin: new Date().toISOString(),
    version: 1,
    foto_path: ruta,
  });
  if (error) throw error;
  return ruta;
}

async function existeFoto(ruta: string): Promise<boolean> {
  const carpeta = ruta.slice(0, ruta.lastIndexOf("/"));
  const { data } = await admin().storage.from("fotos-entreno").list(carpeta);
  return (data ?? []).some((archivo) => `${carpeta}/${archivo.name}` === ruta);
}

async function llamar(
  funcion: string,
  token: string | null,
  cuerpo: unknown,
  encabezados: Record<string, string> = {},
): Promise<{ estado: number; cuerpo: unknown }> {
  const respuesta = await fetch(`${URL}/functions/v1/${funcion}`, {
    method: "POST",
    headers: {
      apikey: CLAVE_PUBLICA,
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...encabezados,
    },
    body: JSON.stringify(cuerpo),
  });
  return { estado: respuesta.status, cuerpo: await respuesta.json() };
}

function codigo(cuerpo: unknown): string {
  return errorFuncionSchema.parse(cuerpo).error.codigo;
}

async function cuenta(tabla: "membresia" | "entrenamiento", usuario: string, gimnasio: string): Promise<number> {
  const { count, error } = await admin()
    .from(tabla)
    .select("*", { count: "exact", head: true })
    .eq("usuario_id", usuario)
    .eq("gimnasio_id", gimnasio);
  if (error) throw error;
  return count ?? 0;
}

async function existeUsuario(id: string): Promise<boolean> {
  const { data } = await admin().auth.admin.getUserById(id);
  return Boolean(data.user);
}

afterAll(async () => {
  for (const id of creadas) {
    await admin().auth.admin.deleteUser(id);
  }
  await borrarExportacionesDePrueba();
});

describe("borrar-mi-cuenta", () => {
  it("sin sesión responde SIN_SESION", async () => {
    const r = await llamar("borrar-mi-cuenta", null, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(401);
    expect(codigo(r.cuerpo)).toBe("SIN_SESION");
  });

  it("sin la palabra BORRAR responde DATOS_INVALIDOS y no borra", async () => {
    const socio = await crearSocio([NORTE]);
    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "borrar" });
    expect(r.estado).toBe(400);
    expect(codigo(r.cuerpo)).toBe("DATOS_INVALIDOS");
    expect(await cuenta("membresia", socio.id, NORTE)).toBe(1);
  });

  it("con un ingreso de hace más de 10 minutos pide reingresar", async () => {
    const socio = await crearSocio([NORTE]);
    sql(`update auth.users set last_sign_in_at = now() - interval '11 minutes' where id = '${socio.id}'`);
    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(403);
    expect(codigo(r.cuerpo)).toBe("REINGRESO_NECESARIO");
    expect(await cuenta("membresia", socio.id, NORTE)).toBe(1);
  });

  it("el personal de la cadena no puede borrar", async () => {
    const token = await ingresar("entrenador.dos@ejemplo.test");
    const r = await llamar("borrar-mi-cuenta", token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(403);
    expect(codigo(r.cuerpo)).toBe("ROL_DE_PERSONAL");
  });

  it("en su última cadena borra datos, fotos y el usuario de Auth", async () => {
    const socio = await crearSocio([NORTE]);
    const foto = await entrenamientoConFoto(socio, NORTE);
    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(200);
    expect(respuestaBorrarCuentaSchema.parse(r.cuerpo)).toEqual({ ok: true, usuarioBorrado: true });
    expect(await existeFoto(foto)).toBe(false);
    expect(await cuenta("entrenamiento", socio.id, NORTE)).toBe(0);
    expect(await existeUsuario(socio.id)).toBe(false);
  });

  it("con otra cadena borra solo esta y el usuario sigue", async () => {
    const socio = await crearSocio([NORTE, SUR]);
    const fotoNorte = await entrenamientoConFoto(socio, NORTE);
    const fotoSur = await entrenamientoConFoto(socio, SUR);
    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(200);
    expect(respuestaBorrarCuentaSchema.parse(r.cuerpo)).toEqual({ ok: true, usuarioBorrado: false });
    expect(await existeFoto(fotoNorte)).toBe(false);
    expect(await existeFoto(fotoSur)).toBe(true);
    expect(await cuenta("membresia", socio.id, NORTE)).toBe(0);
    expect(await cuenta("membresia", socio.id, SUR)).toBe(1);
    expect(await cuenta("entrenamiento", socio.id, SUR)).toBe(1);
    expect(await existeUsuario(socio.id)).toBe(true);

    // Sin membresía en esa cadena y con otra viva no queda nada por hacer.
    const otra = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(otra.estado).toBe(404);
    expect(codigo(otra.cuerpo)).toBe("SIN_MEMBRESIA");
  });

  it("repetir el pedido completa lo que faltaba (el usuario de Auth)", async () => {
    const socio = await crearSocio([NORTE]);
    // Simula un corte después del borrado en la base y antes de borrar el usuario.
    const { error } = await admin().rpc("borrar_datos_titular", { p_usuario: socio.id, p_gimnasio: NORTE });
    if (error) throw error;
    expect(await existeUsuario(socio.id)).toBe(true);
    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(200);
    expect(respuestaBorrarCuentaSchema.parse(r.cuerpo)).toEqual({ ok: true, usuarioBorrado: true });
    expect(await existeUsuario(socio.id)).toBe(false);
  });
});

// -----------------------------------------------------------------------------
// Exportación y limpieza
// -----------------------------------------------------------------------------

const exportadores: string[] = [];

async function archivosExportados(usuario: string, gimnasio: string): Promise<string[]> {
  const { data, error } = await admin().storage.from("exportaciones").list(`${usuario}/${gimnasio}`);
  if (error) throw error;
  return (data ?? []).map((archivo) => `${usuario}/${gimnasio}/${archivo.name}`);
}

async function borrarExportacionesDePrueba(): Promise<void> {
  for (const usuario of exportadores) {
    for (const gimnasio of [NORTE, SUR]) {
      const rutas = await archivosExportados(usuario, gimnasio);
      if (rutas.length > 0) await admin().storage.from("exportaciones").remove(rutas);
    }
  }
}

describe("exportar-mis-datos", () => {
  it("sin sesión responde SIN_SESION", async () => {
    const r = await llamar("exportar-mis-datos", null, { gimnasioId: NORTE });
    expect(r.estado).toBe(401);
    expect(codigo(r.cuerpo)).toBe("SIN_SESION");
  });

  it("sin membresía en esa cadena responde SIN_MEMBRESIA", async () => {
    const socio = await crearSocio([NORTE]);
    const r = await llamar("exportar-mis-datos", socio.token, { gimnasioId: SUR });
    expect(r.estado).toBe(404);
    expect(codigo(r.cuerpo)).toBe("SIN_MEMBRESIA");
  });

  it("guarda el archivo y devuelve un enlace de 15 minutos con las fotos firmadas", async () => {
    const socio = await crearSocio([NORTE]);
    exportadores.push(socio.id);
    const foto = await entrenamientoConFoto(socio, NORTE);
    const antes = Date.now();
    const r = await llamar("exportar-mis-datos", socio.token, { gimnasioId: NORTE });
    expect(r.estado).toBe(200);
    const respuesta = respuestaExportarDatosSchema.parse(r.cuerpo);
    const vence = Date.parse(respuesta.venceEn) - antes;
    expect(vence).toBeGreaterThan(14 * 60_000);
    expect(vence).toBeLessThanOrEqual(16 * 60_000);
    expect(respuesta.nombreArchivo).toMatch(/^mis-datos-\d{4}-\d{2}-\d{2}\.json$/);
    expect(await archivosExportados(socio.id, NORTE)).toHaveLength(1);

    const archivo = await fetch(respuesta.url);
    expect(archivo.status).toBe(200);
    const datos = (await archivo.json()) as {
      cadena: { id: string };
      entrenamientos: Array<{ usuario_id: string }>;
      fotos: Array<{ ruta: string; url: string }>;
    };
    expect(datos.cadena.id).toBe(NORTE);
    expect(datos.entrenamientos).toHaveLength(1);
    expect(datos.entrenamientos[0]?.usuario_id).toBe(socio.id);
    expect(datos.fotos).toHaveLength(1);
    expect(datos.fotos[0]?.ruta).toBe(foto);
    expect((await fetch(datos.fotos[0]?.url ?? "")).status).toBe(200);
  });

  it("permite una exportación cada 5 minutos", async () => {
    const socio = await crearSocio([NORTE]);
    exportadores.push(socio.id);
    expect((await llamar("exportar-mis-datos", socio.token, { gimnasioId: NORTE })).estado).toBe(200);
    const otra = await llamar("exportar-mis-datos", socio.token, { gimnasioId: NORTE });
    expect(otra.estado).toBe(429);
    expect(codigo(otra.cuerpo)).toBe("DEMASIADOS_PEDIDOS");

    // Pasados los 5 minutos vuelve a dejar.
    sql(
      `update storage.objects set created_at = now() - interval '6 minutes'
       where bucket_id = 'exportaciones' and name like '${socio.id}/%'`,
    );
    expect((await llamar("exportar-mis-datos", socio.token, { gimnasioId: NORTE })).estado).toBe(200);
  });
});

describe("limpiar-exportaciones", () => {
  const CLAVE = `clave-${corrida}`;

  afterAll(() => {
    sql("delete from vault.secrets where name = 'clave_limpieza'");
  });

  it("sin la clave de la tarea rechaza la llamada", async () => {
    sql("delete from vault.secrets where name = 'clave_limpieza'");
    sql(`select vault.create_secret('${CLAVE}', 'clave_limpieza')`);
    expect((await llamar("limpiar-exportaciones", null, {})).estado).toBe(401);
    expect((await llamar("limpiar-exportaciones", null, {}, { "x-clave-limpieza": "otra" })).estado).toBe(401);
  });

  it("borra los archivos de más de 24 horas y deja los nuevos", async () => {
    const socio = await crearSocio([NORTE]);
    exportadores.push(socio.id);
    expect((await llamar("exportar-mis-datos", socio.token, { gimnasioId: NORTE })).estado).toBe(200);
    const [viejo] = await archivosExportados(socio.id, NORTE);
    sql(
      `update storage.objects set created_at = now() - interval '25 hours'
       where bucket_id = 'exportaciones' and name = '${viejo}'`,
    );
    const nuevo = `${socio.id}/${NORTE}/nuevo.json`;
    await admin()
      .storage.from("exportaciones")
      .upload(nuevo, new Blob(["{}"], { type: "application/json" }));

    const r = await llamar("limpiar-exportaciones", null, {}, { "x-clave-limpieza": CLAVE });
    expect(r.estado).toBe(200);
    expect(await archivosExportados(socio.id, NORTE)).toEqual([nuevo]);
  });
});
