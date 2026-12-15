import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import { respuestaBuscarCodigoSchema } from "../../../packages/shared/src/alimentos/codigo-barras-esquemas";

/**
 * C-45 (tarea 3.1): `buscar-codigo-barras` servida contra la Supabase local, con Open Food Facts
 * simulado (config.toml, [edge_runtime.secrets] OFF_MODO). Sin mocks de la base (regla dura 8);
 * datos ficticios.
 *
 *   pnpm db:start && pnpm test:funciones
 *
 * Códigos del simulado: 7790742014122 completo (porción de 15 ml), 7790580143701 sin tabla,
 * 7790000000010 servicio caído, cualquier otro no encontrado.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const CONTRASENA = "Desarrollo123!";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const COMPLETO = "7790742014122";
const SIN_TABLA = "7790580143701";
const CAIDO = "7790000000010";
const DESCONOCIDO = "7799999999992";
const corrida = Date.now().toString(36);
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

async function crearSocio(conConsentimiento = true): Promise<Persona> {
  numero += 1;
  const email = `codigo.${corrida}.${numero}@ejemplo.test`;
  const { data, error } = await admin().auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true });
  if (error) throw error;
  creadas.push(data.user.id);
  sql(`insert into public.membresia (usuario_id, gimnasio_id, rol) values ('${data.user.id}', '${NORTE}', 'socio')`);
  if (conConsentimiento) {
    sql(`insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
         values ('${data.user.id}', '${NORTE}', 'registro_nutricional', 'v-test')`);
  }
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, opcionesCliente);
  const { data: sesion, error: errorSesion } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (errorSesion) throw errorSesion;
  return { id: data.user.id, token: sesion.session.access_token, cliente };
}

interface Respuesta {
  estado: number;
  cuerpo: Record<string, unknown> & { error?: { codigo: string } };
}

async function llamar(token: string | null, cuerpo: unknown): Promise<Respuesta> {
  const respuesta = await fetch(`${URL}/functions/v1/buscar-codigo-barras`, {
    method: "POST",
    headers: {
      apikey: CLAVE_PUBLICA,
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(cuerpo),
  });
  return { estado: respuesta.status, cuerpo: (await respuesta.json()) as Respuesta["cuerpo"] };
}

const buscar = (persona: Persona | null, codigo: string) => llamar(persona?.token ?? null, { gimnasio_id: NORTE, codigo });
const metrica = (resultado: string) =>
  Number(sql(`select coalesce(sum(cantidad), 0) from public.metrica_codigo_barras where origen = 'open_food_facts' and resultado = '${resultado}'`));
const consultas = (persona: Persona) => Number(sql(`select count(*) from public.consulta_codigo_barras where usuario_id = '${persona.id}'`));
const guardados = (codigo: string) => Number(sql(`select count(*) from public.alimento where fuente = 'open_food_facts' and fuente_ref = '${codigo}'`));

beforeAll(() => {
  sql(`delete from public.alimento where fuente = 'open_food_facts' and fuente_ref in ('${COMPLETO}', '${SIN_TABLA}', '${CAIDO}', '${DESCONOCIDO}')`);
});

afterAll(async () => {
  sql(`delete from public.alimento where fuente = 'open_food_facts' and fuente_ref in ('${COMPLETO}', '${SIN_TABLA}', '${CAIDO}', '${DESCONOCIDO}')`);
  for (const id of creadas) {
    sql(`delete from public.consulta_codigo_barras where usuario_id = '${id}'`);
    await admin().auth.admin.deleteUser(id);
  }
});

describe("buscar-codigo-barras", () => {
  it("rechaza sin sesión, con datos inválidos y con un código que no es válido", async () => {
    const socio = await crearSocio();
    expect(await buscar(null, COMPLETO)).toMatchObject({ estado: 401, cuerpo: { error: { codigo: "SIN_SESION" } } });
    expect(await llamar(socio.token, { codigo: COMPLETO })).toMatchObject({ estado: 400, cuerpo: { error: { codigo: "DATOS_INVALIDOS" } } });
    expect(await buscar(socio, "7790580143702")).toMatchObject({ estado: 400, cuerpo: { error: { codigo: "CODIGO_INVALIDO" } } });
    expect(consultas(socio)).toBe(0);
  });

  it("un producto completo se guarda como global de Open Food Facts y se devuelve", async () => {
    const socio = await crearSocio();
    const antes = metrica("completo");
    const r = await buscar(socio, COMPLETO);
    expect(r.estado).toBe(200);
    const cuerpo = respuestaBuscarCodigoSchema.parse(r.cuerpo);
    expect(cuerpo).toMatchObject({ estado: "encontrado", origen: "open_food_facts" });
    const id = cuerpo.estado === "encontrado" ? cuerpo.alimento_id : "";

    expect(sql(`select ambito || '/' || fuente || '/' || verificado || '/' || codigo_barras || '/' || kcal_100g from public.alimento where id = '${id}'`))
      .toBe("global/open_food_facts/false/7790742014122/340.0");
    expect(sql(`select nombre || ':' || gramos from public.porcion_alimento where alimento_id = '${id}'`)).toBe("porción:15.0");
    expect(consultas(socio)).toBe(1);
    expect(metrica("completo")).toBe(antes + 1);

    // La segunda vez no duplica el alimento y la base ya lo encuentra sola.
    const otra = respuestaBuscarCodigoSchema.parse((await buscar(socio, COMPLETO)).cuerpo);
    expect(otra).toMatchObject({ estado: "encontrado", alimento_id: id });
    expect(guardados(COMPLETO)).toBe(1);
    const { data } = await socio.cliente.rpc("buscar_por_codigo_barras", { p_gimnasio: NORTE, p_codigo: COMPLETO });
    expect(data?.[0]).toMatchObject({ id, origen: "base" });
  });

  it("un producto sin tabla nutricional no se guarda y vuelve como borrador incompleto", async () => {
    const socio = await crearSocio();
    const antes = metrica("incompleto");
    const r = await buscar(socio, SIN_TABLA);
    expect(r.estado).toBe(200);
    const cuerpo = respuestaBuscarCodigoSchema.parse(r.cuerpo);
    expect(cuerpo.estado).toBe("incompleto");
    if (cuerpo.estado === "incompleto") {
      expect(cuerpo.borrador).toMatchObject({ codigo: SIN_TABLA, nombre: "Gelatina uva - Arcor", kcal100g: null });
      expect(cuerpo.borrador.faltan).toEqual(["kcal", "proteinas", "carbohidratos", "grasas"]);
    }
    expect(guardados(SIN_TABLA)).toBe(0);
    expect(metrica("incompleto")).toBe(antes + 1);
  });

  it("un producto que no está suma un no encontrado, y con el servicio caído no suma nada", async () => {
    const socio = await crearSocio();
    const antes = metrica("no_encontrado");
    expect((await buscar(socio, DESCONOCIDO)).cuerpo).toEqual({ estado: "no_encontrado" });
    expect(metrica("no_encontrado")).toBe(antes + 1);

    const total = (metrica("completo") + metrica("incompleto") + metrica("no_encontrado"));
    expect((await buscar(socio, CAIDO)).cuerpo).toEqual({ estado: "no_disponible" });
    expect(metrica("completo") + metrica("incompleto") + metrica("no_encontrado")).toBe(total);
  });

  it("sin el consentimiento de nutrición no consulta nada", async () => {
    const socio = await crearSocio(false);
    expect(await buscar(socio, COMPLETO)).toMatchObject({ estado: 403, cuerpo: { error: { codigo: "SIN_PERMISO" } } });
    expect(consultas(socio)).toBe(0);
  });

  it("pasado el tope de 30 consultas en 10 minutos responde 429", async () => {
    const socio = await crearSocio();
    sql(`insert into public.consulta_codigo_barras (usuario_id) select '${socio.id}' from generate_series(1, 30)`);
    expect(await buscar(socio, DESCONOCIDO)).toMatchObject({ estado: 429, cuerpo: { error: { codigo: "DEMASIADAS_CONSULTAS" } } });
    expect(consultas(socio)).toBe(30);
  });
});
