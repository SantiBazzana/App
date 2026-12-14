import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import {
  URL_FIRMADA_FOTO_COMIDA_SEGUNDOS,
  rutaFotoComida,
} from "../../../packages/shared/src/fotos-comida/esquemas";

/**
 * C-27 (tareas 4.1 a 4.4): Storage y Edge Functions de las fotos de comida contra la Supabase
 * local real, sin mocks (regla dura 8).
 *
 *   pnpm db:start && pnpm test:funciones
 *
 * Las personas se crean acá, con datos ficticios. La service role local NO va en el código:
 * SUPABASE_SERVICE_ROLE_KEY (sale de `supabase status -o env`).
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const CONTRASENA = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const BUCKET = "fotos-comida";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const corrida = Date.now().toString(36);
const CLAVE_LIMPIEZA = `clave-fotos-${corrida}`;
let numero = 0;

type Cliente = ReturnType<typeof createClient<Database>>;
const opcionesCliente = { auth: { persistSession: false, autoRefreshToken: false } };

function admin(): Cliente {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  return createClient<Database>(URL, CLAVE_SERVICIO, opcionesCliente);
}

function sql(consulta: string): string {
  return execFileSync("docker", ["exec", CONTENEDOR_DB, "psql", "-U", "postgres", "-Atc", consulta], {
    encoding: "utf8",
  }).trim();
}

interface Persona {
  id: string;
  email: string;
  token: string;
  cliente: Cliente;
}

const creadas: string[] = [];
let iaAntes = "f";

async function crearSocio(): Promise<Persona> {
  numero += 1;
  const email = `fotos.${corrida}.${numero}@ejemplo.test`;
  const { data, error } = await admin().auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true });
  if (error) throw error;
  creadas.push(data.user.id);
  sql(`insert into public.membresia (usuario_id, gimnasio_id, rol) values ('${data.user.id}', '${NORTE}', 'socio')`);
  sql(`insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
       values ('${data.user.id}', '${NORTE}', 'registro_nutricional', 'v-test'),
              ('${data.user.id}', '${NORTE}', 'fotos_ia', 'v-test')`);
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, opcionesCliente);
  const { data: sesion, error: errorSesion } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (errorSesion) throw errorSesion;
  return { id: data.user.id, email, token: sesion.session.access_token, cliente };
}

/** Registra la foto como el titular y sube el archivo a su ruta. */
async function fotoDelSocio(persona: Persona): Promise<{ id: string; ruta: string }> {
  const id = randomUUID();
  const ruta = rutaFotoComida(persona.id, NORTE, id);
  const { error: errorFila } = await persona.cliente.from("foto_comida").insert({ id, gimnasio_id: NORTE });
  if (errorFila) throw errorFila;
  const { error: errorArchivo } = await persona.cliente.storage
    .from(BUCKET)
    .upload(ruta, new Blob([JPEG], { type: "image/jpeg" }));
  if (errorArchivo) throw errorArchivo;
  return { id, ruta };
}

async function existeArchivo(ruta: string): Promise<boolean> {
  const carpeta = ruta.slice(0, ruta.lastIndexOf("/"));
  const { data } = await admin().storage.from(BUCKET).list(carpeta);
  return (data ?? []).some((archivo) => `${carpeta}/${archivo.name}` === ruta);
}

function filasFoto(id: string): number {
  return Number(sql(`select count(*) from public.foto_comida where id = '${id}'`));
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

/** Segundos de vida que le quedan a una URL firmada de Storage (lee el `exp` de su token). */
function segundosDeVida(url: string): number {
  const token = new globalThis.URL(url).searchParams.get("token");
  if (!token) throw new Error("La URL no trae token");
  const carga = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { exp: number };
  return carga.exp - Math.floor(Date.now() / 1000);
}

/** Las URLs firmadas salen con la dirección interna de Storage; para bajarlas desde acá se pasan por el origen público. */
function aOrigenLocal(url: string): string {
  const original = new globalThis.URL(url);
  return `${URL}${original.pathname}${original.search}`;
}

beforeAll(() => {
  iaAntes = sql(`select ia_habilitada from public.gimnasio where id = '${NORTE}'`);
  sql(`update public.gimnasio set ia_habilitada = true where id = '${NORTE}'`);
});

afterAll(async () => {
  sql("delete from vault.secrets where name = 'clave_limpieza'");
  for (const id of creadas) {
    const { data } = await admin().storage.from(BUCKET).list(`${id}/${NORTE}`);
    const rutas = (data ?? []).map((archivo) => `${id}/${NORTE}/${archivo.name}`);
    if (rutas.length > 0) await admin().storage.from(BUCKET).remove(rutas);
    sql(`delete from public.foto_comida where usuario_id = '${id}'`);
    sql(`delete from public.registro_comida where usuario_id = '${id}'`);
    sql(`delete from public.consentimiento where usuario_id = '${id}'`);
    sql(`delete from public.membresia where usuario_id = '${id}'`);
    await admin().auth.admin.deleteUser(id);
  }
  sql(`update public.gimnasio set ia_habilitada = ${iaAntes === "t"} where id = '${NORTE}'`);
});

describe("URLs firmadas de fotos-comida", () => {
  it("la que pide el socio con la constante compartida vive 10 minutos como máximo y sirve la imagen", async () => {
    const socio = await crearSocio();
    const foto = await fotoDelSocio(socio);
    const { data, error } = await socio.cliente.storage
      .from(BUCKET)
      .createSignedUrl(foto.ruta, URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
    expect(error).toBeNull();
    const url = data?.signedUrl ?? "";
    expect(segundosDeVida(url)).toBeLessThanOrEqual(URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
    expect((await fetch(aOrigenLocal(url))).status).toBe(200);
  });

  it("una URL vencida deja de servir la imagen", async () => {
    const socio = await crearSocio();
    const foto = await fotoDelSocio(socio);
    const { data } = await socio.cliente.storage.from(BUCKET).createSignedUrl(foto.ruta, 1);
    const url = aOrigenLocal(data?.signedUrl ?? "");
    expect((await fetch(url)).status).toBe(200);
    await new Promise((resolver) => setTimeout(resolver, 2500));
    expect((await fetch(url)).status).toBeGreaterThanOrEqual(400);
  });

  it("otra persona no puede firmar la foto del titular", async () => {
    const titular = await crearSocio();
    const intruso = await crearSocio();
    const foto = await fotoDelSocio(titular);
    const { data, error } = await intruso.cliente.storage
      .from(BUCKET)
      .createSignedUrl(foto.ruta, URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it("al retirar registro_nutricional ya no se puede firmar, y al volver a otorgarlo sí", async () => {
    const socio = await crearSocio();
    const foto = await fotoDelSocio(socio);
    sql(`update public.consentimiento set retirado_en = now()
         where usuario_id = '${socio.id}' and tipo = 'registro_nutricional'`);
    const retirado = await socio.cliente.storage.from(BUCKET).createSignedUrl(foto.ruta, URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
    expect(retirado.data).toBeNull();
    sql(`insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
         values ('${socio.id}', '${NORTE}', 'registro_nutricional', 'v-test-2')`);
    const vuelto = await socio.cliente.storage.from(BUCKET).createSignedUrl(foto.ruta, URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
    expect(vuelto.error).toBeNull();
  });
});

describe("exportar-mis-datos con fotos de comida", () => {
  it("trae la foto y su análisis, con URLs de 10 minutos", async () => {
    const socio = await crearSocio();
    const foto = await fotoDelSocio(socio);
    sql(`insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, dia_cadena)
         values ('${foto.id}', '${socio.id}', '${NORTE}', 'ok', current_date)`);

    const r = await llamar("exportar-mis-datos", socio.token, { gimnasioId: NORTE });
    expect(r.estado).toBe(200);
    const { url } = r.cuerpo as { url: string };
    const archivo = (await (await fetch(aOrigenLocal(url))).json()) as {
      fotos_comida: Array<{ id: string }>;
      analisis_ia: Array<{ foto_id: string }>;
      fotosComida: Array<{ ruta: string; url: string }>;
    };
    expect(archivo.fotos_comida.map((f) => f.id)).toEqual([foto.id]);
    expect(archivo.analisis_ia.map((a) => a.foto_id)).toEqual([foto.id]);
    expect(archivo.fotosComida.map((f) => f.ruta)).toEqual([foto.ruta]);
    expect(segundosDeVida(archivo.fotosComida[0]?.url ?? "")).toBeLessThanOrEqual(URL_FIRMADA_FOTO_COMIDA_SEGUNDOS);
  });
});

describe("borrar-mi-cuenta con fotos de comida", () => {
  it("borra los archivos de fotos-comida, las filas y los análisis", async () => {
    const socio = await crearSocio();
    const foto = await fotoDelSocio(socio);
    sql(`insert into public.analisis_ia (foto_id, usuario_id, gimnasio_id, estado, dia_cadena)
         values ('${foto.id}', '${socio.id}', '${NORTE}', 'ok', current_date)`);
    expect(await existeArchivo(foto.ruta)).toBe(true);

    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(200);
    expect(await existeArchivo(foto.ruta)).toBe(false);
    expect(filasFoto(foto.id)).toBe(0);
    expect(Number(sql(`select count(*) from public.analisis_ia where foto_id = '${foto.id}'`))).toBe(0);
  });
});

describe("limpiar-media-huerfana con fotos de comida", () => {
  it("borra la foto sin comida de más de 24 horas y deja la confirmada y la reciente", async () => {
    sql("delete from vault.secrets where name = 'clave_limpieza'");
    sql(`select vault.create_secret('${CLAVE_LIMPIEZA}', 'clave_limpieza')`);
    const socio = await crearSocio();
    const vieja = await fotoDelSocio(socio);
    const confirmada = await fotoDelSocio(socio);
    const reciente = await fotoDelSocio(socio);
    sql(`update public.foto_comida set creado_en = now() - interval '48 hours' where id in ('${vieja.id}', '${confirmada.id}')`);
    const comida = randomUUID();
    sql(`insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
         values ('${comida}', '${socio.id}', '${NORTE}', current_date, 'cena')`);
    sql(`update public.foto_comida set registro_id = '${comida}' where id = '${confirmada.id}'`);

    const r = await llamar("limpiar-media-huerfana", null, {}, { "x-clave-limpieza": CLAVE_LIMPIEZA });
    expect(r.estado).toBe(200);

    expect(await existeArchivo(vieja.ruta)).toBe(false);
    expect(filasFoto(vieja.id)).toBe(0);
    expect(await existeArchivo(confirmada.ruta)).toBe(true);
    expect(filasFoto(confirmada.id)).toBe(1);
    expect(await existeArchivo(reciente.ruta)).toBe(true);
    expect(filasFoto(reciente.id)).toBe(1);
  });

  it("borra la foto de una comida borrada hace más de 24 horas y deja la recién borrada", async () => {
    sql("delete from vault.secrets where name = 'clave_limpieza'");
    sql(`select vault.create_secret('${CLAVE_LIMPIEZA}', 'clave_limpieza')`);
    const socio = await crearSocio();
    const borrada = await fotoDelSocio(socio);
    const recienBorrada = await fotoDelSocio(socio);
    const comidaBorrada = randomUUID();
    const comidaReciente = randomUUID();
    sql(`insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento)
         values ('${comidaBorrada}', '${socio.id}', '${NORTE}', current_date, 'cena'),
                ('${comidaReciente}', '${socio.id}', '${NORTE}', current_date, 'almuerzo')`);
    sql(`update public.foto_comida set registro_id = '${comidaBorrada}' where id = '${borrada.id}'`);
    sql(`update public.foto_comida set registro_id = '${comidaReciente}' where id = '${recienBorrada.id}'`);
    sql(`update public.registro_comida set borrado_en = now() - interval '25 hours' where id = '${comidaBorrada}'`);
    sql(`update public.registro_comida set borrado_en = now() where id = '${comidaReciente}'`);

    const r = await llamar("limpiar-media-huerfana", null, {}, { "x-clave-limpieza": CLAVE_LIMPIEZA });
    expect(r.estado).toBe(200);

    expect(await existeArchivo(borrada.ruta)).toBe(false);
    expect(filasFoto(borrada.id)).toBe(0);
    expect(await existeArchivo(recienBorrada.ruta)).toBe(true);
    expect(filasFoto(recienBorrada.id)).toBe(1);
  });
});
