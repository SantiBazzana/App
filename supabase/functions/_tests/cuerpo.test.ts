import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import { respuestaBorrarCuentaSchema, respuestaExportarDatosSchema } from "../../../packages/shared/src/datos-titular/esquemas";

/**
 * C-34 (tareas 3.1 a 3.3): medidas y fotos de progreso en `exportar-mis-datos`, `borrar-mi-cuenta` y
 * `limpiar-media-huerfana`, contra la Supabase local real con las funciones servidas (`pnpm test:funciones`).
 * Las personas se crean acá, con datos ficticios, para no tocar el seed.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const CONTRASENA = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SUR = "b0000000-0000-4000-8000-000000000002";
const CLAVE = `clave-cuerpo-${Date.now().toString(36)}`;
const BUCKET = "fotos-progreso";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const corrida = Date.now().toString(36);
let numero = 0;

const opcionesCliente = { auth: { persistSession: false, autoRefreshToken: false } };

function admin() {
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
  token: string;
}

const creadas: string[] = [];
const exportadores: string[] = [];

async function crearSocio(gimnasios: string[]): Promise<Persona> {
  numero += 1;
  const email = `cuerpo.${corrida}.${numero}@ejemplo.test`;
  const { data, error } = await admin().auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true });
  if (error) throw error;
  creadas.push(data.user.id);
  for (const gimnasio of gimnasios) {
    const { error: errorMembresia } = await admin()
      .from("membresia")
      .insert({ usuario_id: data.user.id, gimnasio_id: gimnasio, rol: "socio" });
    if (errorMembresia) throw errorMembresia;
  }
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, opcionesCliente);
  const { data: sesion, error: errorIngreso } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (errorIngreso) throw errorIngreso;
  return { id: data.user.id, token: sesion.session.access_token };
}

/** Una medición con una zona propia y una foto de progreso confirmada, con su archivo, en la cadena. */
async function cuerpoDe(persona: Persona, gimnasio: string, confirmada = true): Promise<{ foto: string; fotoId: string }> {
  const medida = randomUUID();
  const zona = randomUUID();
  const fotoId = randomUUID();
  const ruta = `${persona.id}/${gimnasio}/${fotoId}.jpg`;
  sql(`insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
       values ('${persona.id}', '${gimnasio}', 'medidas_corporales', 'v-test')`);
  sql(`insert into public.medida_corporal (id, usuario_id, gimnasio_id, fecha, peso_kg)
       values ('${medida}', '${persona.id}', '${gimnasio}', current_date, 70)`);
  sql(`insert into public.zona_medida (id, usuario_id, gimnasio_id, nombre, nombre_norm, tipo)
       values ('${zona}', '${persona.id}', '${gimnasio}', 'Subescapular', 'subescapular', 'pliegue')`);
  sql(`insert into public.valor_zona_medida (medida_id, zona_id, valor) values ('${medida}', '${zona}', 14.5)`);
  sql(`insert into public.foto_progreso (id, usuario_id, gimnasio_id, fecha, pose, storage_path, confirmada_en)
       values ('${fotoId}', '${persona.id}', '${gimnasio}', current_date, 'frente', '${ruta}', ${confirmada ? "now()" : "null"})`);
  const { error } = await admin().storage.from(BUCKET).upload(ruta, new Blob([JPEG], { type: "image/jpeg" }));
  if (error) throw error;
  return { foto: ruta, fotoId };
}

async function existeArchivo(ruta: string): Promise<boolean> {
  const carpeta = ruta.slice(0, ruta.lastIndexOf("/"));
  const { data } = await admin().storage.from(BUCKET).list(carpeta);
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

afterAll(async () => {
  sql("delete from vault.secrets where name = 'clave_limpieza'");
  for (const id of creadas) {
    // Primero los datos de cada cadena (consentimientos inmutables incluidos); si no, el usuario no se puede borrar.
    for (const gimnasio of [NORTE, SUR]) await admin().rpc("borrar_datos_titular", { p_usuario: id, p_gimnasio: gimnasio });
    await admin().auth.admin.deleteUser(id);
  }
  for (const usuario of exportadores) {
    for (const gimnasio of [NORTE, SUR]) {
      const { data } = await admin().storage.from("exportaciones").list(`${usuario}/${gimnasio}`);
      const rutas = (data ?? []).map((a) => `${usuario}/${gimnasio}/${a.name}`);
      if (rutas.length > 0) await admin().storage.from("exportaciones").remove(rutas);
    }
  }
});

describe("exportar-mis-datos con medidas y fotos de progreso", () => {
  it("incluye mediciones, zonas, valores y las fotos con su enlace firmado, aunque el consentimiento esté retirado", async () => {
    const socio = await crearSocio([NORTE]);
    exportadores.push(socio.id);
    const { foto } = await cuerpoDe(socio, NORTE);
    sql(`update public.consentimiento set retirado_en = now()
         where usuario_id = '${socio.id}' and tipo = 'medidas_corporales'`);

    const r = await llamar("exportar-mis-datos", socio.token, { gimnasioId: NORTE });
    expect(r.estado).toBe(200);
    const respuesta = respuestaExportarDatosSchema.parse(r.cuerpo);
    const datos = (await (await fetch(respuesta.url)).json()) as {
      medidas_corporales: Array<{ peso_kg: number }>;
      zonas_medida: Array<{ nombre: string; tipo: string }>;
      valores_zona_medida: Array<{ valor: number }>;
      fotos_progreso: Array<{ pose: string }>;
      fotosProgreso: Array<{ ruta: string; url: string }>;
    };
    expect(datos.medidas_corporales).toHaveLength(1);
    expect(Number(datos.medidas_corporales[0]?.peso_kg)).toBe(70);
    expect(datos.zonas_medida[0]).toMatchObject({ nombre: "Subescapular", tipo: "pliegue" });
    expect(Number(datos.valores_zona_medida[0]?.valor)).toBe(14.5);
    expect(datos.fotos_progreso[0]?.pose).toBe("frente");
    expect(datos.fotosProgreso).toHaveLength(1);
    expect(datos.fotosProgreso[0]?.ruta).toBe(foto);
    expect((await fetch(datos.fotosProgreso[0]?.url ?? "")).status).toBe(200);
  });
});

describe("borrar-mi-cuenta con medidas y fotos de progreso", () => {
  it("borra las filas y los archivos de esa cadena y deja los de la otra", async () => {
    const socio = await crearSocio([NORTE, SUR]);
    const norte = await cuerpoDe(socio, NORTE);
    const sur = await cuerpoDe(socio, SUR);

    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(200);
    expect(respuestaBorrarCuentaSchema.parse(r.cuerpo)).toEqual({ ok: true, usuarioBorrado: false });

    expect(await existeArchivo(norte.foto)).toBe(false);
    expect(await existeArchivo(sur.foto)).toBe(true);
    expect(sql(`select count(*) from public.foto_progreso where usuario_id = '${socio.id}' and gimnasio_id = '${NORTE}'`)).toBe("0");
    expect(sql(`select count(*) from public.medida_corporal where usuario_id = '${socio.id}' and gimnasio_id = '${NORTE}'`)).toBe("0");
    expect(sql(`select count(*) from public.zona_medida where usuario_id = '${socio.id}' and gimnasio_id = '${NORTE}'`)).toBe("0");
    expect(sql(`select count(*) from public.foto_progreso where usuario_id = '${socio.id}' and gimnasio_id = '${SUR}'`)).toBe("1");
    expect(sql(`select count(*) from public.medida_corporal where usuario_id = '${socio.id}' and gimnasio_id = '${SUR}'`)).toBe("1");
  });

  it("en su última cadena borra también los archivos", async () => {
    const socio = await crearSocio([NORTE]);
    const { foto } = await cuerpoDe(socio, NORTE);
    const r = await llamar("borrar-mi-cuenta", socio.token, { gimnasioId: NORTE, confirmacion: "BORRAR" });
    expect(r.estado).toBe(200);
    expect(await existeArchivo(foto)).toBe(false);
  });
});

describe("limpiar-media-huerfana con fotos de progreso", () => {
  it("borra las fotos sin confirmar de más de 24 horas, con su archivo, y deja las demás", async () => {
    sql("delete from vault.secrets where name = 'clave_limpieza'");
    sql(`select vault.create_secret('${CLAVE}', 'clave_limpieza')`);
    const socio = await crearSocio([NORTE]);
    const confirmada = await cuerpoDe(socio, NORTE, true);
    // Una segunda foto sin confirmar (otra pose), vieja y con archivo; y una sin confirmar pero reciente.
    const vieja = randomUUID();
    const reciente = randomUUID();
    for (const [id, pose, horas] of [[vieja, "perfil", 30], [reciente, "espalda", 1]] as const) {
      const ruta = `${socio.id}/${NORTE}/${id}.jpg`;
      sql(`insert into public.foto_progreso (id, usuario_id, gimnasio_id, fecha, pose, storage_path, creada_en)
           values ('${id}', '${socio.id}', '${NORTE}', current_date, '${pose}', '${ruta}', now() - interval '${horas} hours')`);
      const { error } = await admin().storage.from(BUCKET).upload(ruta, new Blob([JPEG], { type: "image/jpeg" }));
      if (error) throw error;
    }

    const sinClave = await llamar("limpiar-media-huerfana", null, {});
    expect(sinClave.estado).toBe(401);
    expect(await existeArchivo(`${socio.id}/${NORTE}/${vieja}.jpg`)).toBe(true);

    const r = await llamar("limpiar-media-huerfana", null, {}, { "x-clave-limpieza": CLAVE });
    expect(r.estado).toBe(200);
    expect(await existeArchivo(`${socio.id}/${NORTE}/${vieja}.jpg`)).toBe(false);
    expect(sql(`select count(*) from public.foto_progreso where id = '${vieja}'`)).toBe("0");
    expect(await existeArchivo(`${socio.id}/${NORTE}/${reciente}.jpg`)).toBe(true);
    expect(await existeArchivo(confirmada.foto)).toBe(true);
    expect(sql(`select count(*) from public.foto_progreso where id in ('${reciente}', '${confirmada.fotoId}')`)).toBe("2");
  });
});
