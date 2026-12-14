import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import { rutaFotoComida } from "../../../packages/shared/src/fotos-comida/esquemas";
import { resultadoAnalisisIaSchema } from "../../../packages/shared/src/ia-fotos/analisis";
import { jpegDePrueba } from "../../../packages/shared/src/ia-fotos/pruebas";

/**
 * C-28 (tarea 3.2): `analizar-foto` y `reintentar-analisis-ia` servidas contra la Supabase local,
 * con el proveedor `simulado` (config.toml, [edge_runtime.secrets]). El escenario del simulado va
 * en el comentario del JPEG de prueba. Sin mocks de la base (regla dura 8); datos ficticios.
 *
 *   pnpm db:start && pnpm test:funciones
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const CONTRASENA = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const BUCKET = "fotos-comida";
const MILANESA = "c2800000-0000-4000-8000-00000000f001";
const corrida = Date.now().toString(36);
const CLAVE_LIMPIEZA = `clave-ia-${corrida}`;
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
  token: string;
  cliente: Cliente;
}

const creadas: string[] = [];
let iaAntes = "f";

async function crearSocio(): Promise<Persona> {
  numero += 1;
  const email = `analisis.${corrida}.${numero}@ejemplo.test`;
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
  return { id: data.user.id, token: sesion.session.access_token, cliente };
}

/** Registra la foto como el titular y sube un JPEG con el escenario del simulado en el comentario. */
async function foto(persona: Persona, escenario = "", ancho = 1024, alto = 768): Promise<string> {
  const id = randomUUID();
  const { error: errorFila } = await persona.cliente.from("foto_comida").insert({ id, gimnasio_id: NORTE });
  if (errorFila) throw errorFila;
  const jpeg = jpegDePrueba(ancho, alto, escenario ? `simulado:${escenario}` : "");
  const { error } = await persona.cliente.storage
    .from(BUCKET)
    .upload(rutaFotoComida(persona.id, NORTE, id), new Blob([jpeg], { type: "image/jpeg" }));
  if (error) throw error;
  return id;
}

interface Respuesta {
  estado: number;
  cuerpo: { analisis_id?: string; estado?: string; resultado?: unknown; error?: { codigo: string } };
}

async function llamar(funcion: string, token: string | null, cuerpo: unknown, encabezados: Record<string, string> = {}): Promise<Respuesta> {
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
  return { estado: respuesta.status, cuerpo: (await respuesta.json()) as Respuesta["cuerpo"] };
}

const analizar = (persona: Persona | null, fotoId: string) => llamar("analizar-foto", persona?.token ?? null, { foto_id: fotoId });

/** Corre la cola como pg_cron, con el próximo intento ya vencido. */
async function correrCola(analisisId: string): Promise<Respuesta> {
  sql(`update public.analisis_ia set proximo_intento_en = now() - interval '1 second' where id = '${analisisId}'`);
  return llamar("reintentar-analisis-ia", null, {}, { "x-clave-limpieza": CLAVE_LIMPIEZA });
}

function analisis(id: string): string {
  return sql(`select estado || '/' || intentos || '/' || coalesce(error_codigo, '-') from public.analisis_ia where id = '${id}'`);
}

function notificaciones(id: string): number {
  return Number(sql(`select count(*) from public.notificacion where analisis_id = '${id}' and tipo = 'analisis_ia'`));
}

beforeAll(() => {
  iaAntes = sql(`select ia_habilitada from public.gimnasio where id = '${NORTE}'`);
  sql(`update public.gimnasio set ia_habilitada = true where id = '${NORTE}'`);
  sql(`insert into public.alimento (id, ambito, nombre, kcal_100g, proteinas_100g, carbohidratos_100g, grasas_100g, fuente, verificado)
       values ('${MILANESA}', 'global', 'Milanesa de carne', 230, 17.3, 10, 12.85, 'plataforma', true)
       on conflict (id) do nothing`);
  sql("delete from vault.secrets where name = 'clave_limpieza'");
  sql(`select vault.create_secret('${CLAVE_LIMPIEZA}', 'clave_limpieza')`);
});

afterAll(async () => {
  sql("delete from vault.secrets where name = 'clave_limpieza'");
  for (const id of creadas) {
    const { data } = await admin().storage.from(BUCKET).list(`${id}/${NORTE}`);
    const rutas = (data ?? []).map((archivo) => `${id}/${NORTE}/${archivo.name}`);
    if (rutas.length > 0) await admin().storage.from(BUCKET).remove(rutas);
    sql(`delete from public.notificacion where usuario_id = '${id}'`);
    sql(`delete from public.foto_comida where usuario_id = '${id}'`);
    await admin().auth.admin.deleteUser(id);
  }
  sql(`delete from public.alimento where id = '${MILANESA}'`);
  sql(`update public.gimnasio set ia_habilitada = ${iaAntes === "t"} where id = '${NORTE}'`);
});

describe("analizar-foto: caso feliz", () => {
  it("devuelve la lista cruzada con la base y las tres preguntas", async () => {
    const socio = await crearSocio();
    const fotoId = await foto(socio);
    const r = await analizar(socio, fotoId);

    expect(r.estado).toBe(200);
    expect(r.cuerpo.estado).toBe("ok");
    const resultado = resultadoAnalisisIaSchema.parse(r.cuerpo.resultado);
    const milanesa = resultado.alimentos.find((a) => a.nombre_detectado === "milanesa de carne");
    expect(milanesa).toMatchObject({ fuente: "base", nombre: "Milanesa de carne", kcal: 414, gramos: 180 });
    expect(resultado.alimentos.find((a) => a.nombre_detectado === "puré de calabaza")?.fuente).toBe("modelo");
    expect(resultado.preguntas).toHaveLength(3);
    expect(analisis(r.cuerpo.analisis_id ?? "")).toBe("ok/1/-");
    expect(sql(`select modelo from public.analisis_ia where id = '${r.cuerpo.analisis_id}'`)).toBe("simulado/simulado");
    expect(notificaciones(r.cuerpo.analisis_id ?? "")).toBe(0);

    // Pedirla otra vez devuelve lo mismo sin otro intento ni otro lugar en la cuota.
    const otra = await analizar(socio, fotoId);
    expect(otra.estado).toBe(200);
    expect(otra.cuerpo.analisis_id).toBe(r.cuerpo.analisis_id);
    expect(otra.cuerpo.resultado).toEqual(r.cuerpo.resultado);
    expect(analisis(r.cuerpo.analisis_id ?? "")).toBe("ok/1/-");
    expect(Number(sql(`select count(*) from public.analisis_ia where usuario_id = '${socio.id}'`))).toBe(1);
  });

  it("una foto sin comida termina ok y sin alimentos", async () => {
    const socio = await crearSocio();
    const r = await analizar(socio, await foto(socio, "sin_comida"));
    expect(r.estado).toBe(200);
    expect(r.cuerpo.resultado).toEqual({ version: 1, sin_alimentos: true, alimentos: [], preguntas: [] });
  });

  it("un JSON corregido al segundo pedido termina ok con un solo intento", async () => {
    const socio = await crearSocio();
    const r = await analizar(socio, await foto(socio, "json_invalido_una_vez"));
    expect(r.estado).toBe(200);
    expect(analisis(r.cuerpo.analisis_id ?? "")).toBe("ok/1/-");
    expect(sql(`select tokens_entrada from public.analisis_ia where id = '${r.cuerpo.analisis_id}'`)).toBe("2000");
  });
});

describe("analizar-foto: rechazos", () => {
  it("sin sesión", async () => {
    const r = await analizar(null, randomUUID());
    expect(r.estado).toBe(401);
    expect(r.cuerpo.error?.codigo).toBe("SIN_SESION");
  });

  it("sin foto_id válido", async () => {
    const socio = await crearSocio();
    const r = await llamar("analizar-foto", socio.token, { foto_id: "no-es-uuid" });
    expect(r.estado).toBe(400);
    expect(r.cuerpo.error?.codigo).toBe("DATOS_INVALIDOS");
  });

  it("la foto de otro socio", async () => {
    const duena = await crearSocio();
    const otro = await crearSocio();
    const r = await analizar(otro, await foto(duena));
    expect(r.estado).toBe(403);
    expect(r.cuerpo.error?.codigo).toBe("FOTO_AJENA");
  });

  it("el cuarto análisis del día", async () => {
    const socio = await crearSocio();
    for (let i = 0; i < 3; i += 1) {
      expect((await analizar(socio, await foto(socio))).estado).toBe(200);
    }
    const r = await analizar(socio, await foto(socio));
    expect(r.estado).toBe(429);
    expect(r.cuerpo.error?.codigo).toBe("CUOTA_AGOTADA");
  });

  it("una imagen de más de 1024 px termina en error y devuelve el lugar", async () => {
    const socio = await crearSocio();
    const r = await analizar(socio, await foto(socio, "", 2048, 1536));
    expect(r.estado).toBe(422);
    expect(r.cuerpo.error?.codigo).toBe("IMAGEN_INVALIDA");
    expect(analisis(r.cuerpo.analisis_id ?? "")).toBe("error/1/IMAGEN_INVALIDA");
    const { data } = await socio.cliente.rpc("mi_cuota_ia", { p_gimnasio: NORTE });
    expect(data?.[0]?.usados).toBe(0);
  });

  it("un JSON inválido dos veces termina en error, sin cola", async () => {
    const socio = await crearSocio();
    const r = await analizar(socio, await foto(socio, "json_invalido"));
    expect(r.estado).toBe(422);
    expect(r.cuerpo.error?.codigo).toBe("JSON_INVALIDO");
    expect(analisis(r.cuerpo.analisis_id ?? "")).toBe("error/1/JSON_INVALIDO");
  });
});

describe("cola de reintentos (RN-IA-09)", () => {
  it("sin la clave no corre", async () => {
    const r = await llamar("reintentar-analisis-ia", null, {}, { "x-clave-limpieza": "otra" });
    expect(r.estado).toBe(401);
  });

  it("un timeout queda reintentando y la cola lo termina ok con aviso", async () => {
    const socio = await crearSocio();
    const r = await analizar(socio, await foto(socio, "falla:1:TIMEOUT"));
    expect(r.estado).toBe(202);
    expect(r.cuerpo.estado).toBe("reintentando");
    const id = r.cuerpo.analisis_id ?? "";
    expect(analisis(id)).toBe("reintentando/1/TIMEOUT");

    expect((await correrCola(id)).estado).toBe(200);
    expect(analisis(id)).toBe("ok/2/-");
    expect(notificaciones(id)).toBe(1);
    expect(resultadoAnalisisIaSchema.safeParse(JSON.parse(sql(`select respuesta_json from public.analisis_ia where id = '${id}'`))).success).toBe(true);
  });

  it("tres fallos terminan en REINTENTOS_AGOTADOS, con aviso y sin gastar cuota", async () => {
    const socio = await crearSocio();
    const id = (await analizar(socio, await foto(socio, "falla:3:SERVIDOR"))).cuerpo.analisis_id ?? "";
    await correrCola(id);
    expect(analisis(id)).toBe("reintentando/2/SERVIDOR");
    await correrCola(id);
    expect(analisis(id)).toBe("error/3/REINTENTOS_AGOTADOS");
    expect(notificaciones(id)).toBe(1);
    const { data } = await socio.cliente.rpc("mi_cuota_ia", { p_gimnasio: NORTE });
    expect(data?.[0]?.usados).toBe(0);
  });

  it("si el socio retira fotos_ia mientras espera, termina en error sin llamar al modelo", async () => {
    const socio = await crearSocio();
    const id = (await analizar(socio, await foto(socio, "falla:1:TIMEOUT"))).cuerpo.analisis_id ?? "";
    sql(`update public.consentimiento set retirado_en = now()
          where usuario_id = '${socio.id}' and tipo = 'fotos_ia' and retirado_en is null`);
    await correrCola(id);
    expect(analisis(id)).toBe("error/2/SIN_CONSENTIMIENTO");
    expect(sql(`select tokens_entrada from public.analisis_ia where id = '${id}'`)).toBe("0");
  });

  it("mientras está en la cola, pedirla de nuevo responde que se está reintentando", async () => {
    const socio = await crearSocio();
    const fotoId = await foto(socio, "falla:1:RED");
    const primera = await analizar(socio, fotoId);
    const segunda = await analizar(socio, fotoId);
    expect(segunda.estado).toBe(202);
    expect(segunda.cuerpo).toMatchObject({ analisis_id: primera.cuerpo.analisis_id, estado: "reintentando" });
    expect(analisis(primera.cuerpo.analisis_id ?? "")).toBe("reintentando/1/RED");
  });
});
