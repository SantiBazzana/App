import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { inflateSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import { rutaFotoComida } from "../../../packages/shared/src/fotos-comida/esquemas";
import { jpegDePrueba } from "../../../packages/shared/src/ia-fotos/pruebas";

/**
 * C-32 (tarea 3.1): `generar-informe` contra la Supabase local real, sin mocks (regla dura 8).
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
const SUR = "b0000000-0000-4000-8000-000000000002";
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

/** Día local de la cadena, con `atras` días de diferencia. */
const dia = (atras: number) =>
  sql(`select privado.dia_cadena('${NORTE}') - ${atras}`);

interface Persona {
  id: string;
  token: string;
}

const creadas: string[] = [];

async function crearSocio(opciones: { permisos?: string[]; nacimiento?: string; cadenas?: string[] } = {}): Promise<Persona> {
  numero += 1;
  const email = `informe.${corrida}.${numero}@ejemplo.test`;
  const { data, error } = await admin().auth.admin.createUser({ email, password: CONTRASENA, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  creadas.push(id);
  for (const cadena of opciones.cadenas ?? [NORTE]) {
    sql(`insert into public.membresia (usuario_id, gimnasio_id, rol) values ('${id}', '${cadena}', 'socio')`);
    sql(`update public.perfil_cadena set nombre = 'Ana', apellido = 'Ficticia', fecha_nacimiento = '${opciones.nacimiento ?? "1990-05-05"}'
          where usuario_id = '${id}' and gimnasio_id = '${cadena}'`);
    for (const tipo of opciones.permisos ?? ["compartir_profesional", "registro_nutricional"]) {
      sql(`insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
           values ('${id}', '${cadena}', '${tipo}', 'v-test')`);
    }
  }
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, opcionesCliente);
  const { data: sesion, error: errorSesion } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (errorSesion) throw errorSesion;
  return { id, token: sesion.session.access_token };
}

function comida(persona: Persona, fecha: string, nombre: string, gimnasio = NORTE): string {
  const registro = randomUUID();
  sql(`insert into public.registro_comida (id, usuario_id, gimnasio_id, fecha_local, momento, nota)
       values ('${registro}', '${persona.id}', '${gimnasio}', '${fecha}', 'almuerzo', 'nota secreta')`);
  sql(`insert into public.item_registro_comida (registro_id, origen, nombre, gramos, kcal, proteinas_g, carbohidratos_g, grasas_g)
       values ('${registro}', 'rapida', '${nombre}', null, 500, 30, 40, 20)`);
  return registro;
}

async function foto(persona: Persona, registro: string, contenido: Uint8Array): Promise<void> {
  const id = randomUUID();
  const ruta = rutaFotoComida(persona.id, NORTE, id);
  const { error } = await admin().storage.from("fotos-comida").upload(ruta, new Blob([contenido], { type: "image/jpeg" }));
  if (error) throw error;
  sql(`insert into public.foto_comida (id, usuario_id, gimnasio_id, registro_id, storage_path)
       values ('${id}', '${persona.id}', '${NORTE}', '${registro}', '${ruta}')`);
}

async function pedir(token: string | null, cuerpo: unknown) {
  const respuesta = await fetch(`${URL}/functions/v1/generar-informe`, {
    method: "POST",
    headers: {
      apikey: CLAVE_PUBLICA,
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(cuerpo),
  });
  const bytes = Buffer.from(await respuesta.arrayBuffer());
  const esPdf = respuesta.headers.get("content-type")?.startsWith("application/pdf") ?? false;
  return { estado: respuesta.status, encabezados: respuesta.headers, bytes, cuerpo: esPdf ? null : (JSON.parse(bytes.toString("utf8")) as unknown) };
}

/** El texto que dibuja el PDF: pdf-lib escribe cada línea como hexadecimal WinAnsi en streams comprimidos. */
function textoDelPdf(pdf: Buffer): string {
  const crudo = pdf.toString("latin1");
  const windows = new TextDecoder("windows-1252");
  const partes: string[] = [];
  for (const m of crudo.matchAll(/(?<!end)stream\n([\s\S]*?)\nendstream/g)) {
    let contenido: string;
    try {
      contenido = inflateSync(Buffer.from(m[1] ?? "", "latin1")).toString("latin1");
    } catch {
      continue;
    }
    for (const t of contenido.matchAll(/<([0-9A-Fa-f]*)>\s*Tj/g)) partes.push(windows.decode(Buffer.from(t[1] ?? "", "hex")));
  }
  return partes.join("\n");
}

const pedido = (extra: object = {}) => ({
  gimnasioId: NORTE,
  desde: dia(27),
  hasta: dia(0),
  secciones: ["comidas", "fotos", "peso", "entrenamientos"],
  ...extra,
});

const corta = (iso: string) => iso.split("-").reverse().map(Number).slice(0, 2).join("/");

afterAll(async () => {
  for (const id of creadas) {
    for (const cadena of [NORTE, SUR]) {
      const { data } = await admin().storage.from("fotos-comida").list(`${id}/${cadena}`);
      const rutas = (data ?? []).map((a) => `${id}/${cadena}/${a.name}`);
      if (rutas.length) await admin().storage.from("fotos-comida").remove(rutas);
    }
    sql(`delete from public.foto_comida where usuario_id = '${id}'`);
    sql(`delete from public.registro_comida where usuario_id = '${id}'`);
    sql(`delete from public.entrenamiento where usuario_id = '${id}'`);
    sql(`delete from public.membresia where usuario_id = '${id}'`);
    await admin().auth.admin.deleteUser(id);
  }
});

describe("generar-informe", () => {
  it("sin sesión no genera nada", async () => {
    const r = await pedir(null, pedido());
    expect(r.estado).toBe(401);
    expect(r.cuerpo).toEqual({ error: { codigo: "SIN_SESION" } });
  });

  it("rechaza un cuerpo mal formado", async () => {
    const persona = await crearSocio();
    const r = await pedir(persona.token, pedido({ desde: "ayer" }));
    expect(r.estado).toBe(400);
    expect(r.cuerpo).toEqual({ error: { codigo: "DATOS_INVALIDOS" } });
  });

  it.each([
    ["SIN_CONSENTIMIENTO", 403, { permisos: ["registro_nutricional"] }, {}],
    ["REQUIERE_AUTORIZACION_TUTOR", 403, { nacimiento: "2012-01-01" }, {}],
    ["NO_ES_MIEMBRO", 403, {}, { gimnasioId: SUR }],
    ["RANGO_INVALIDO", 400, {}, { desde: "2025-01-01" }],
    ["SECCIONES_INVALIDAS", 400, {}, { secciones: ["fotos"] }],
    ["SIN_DATOS", 404, {}, {}],
  ])("devuelve %s", async (codigo, estado, opciones, cambios) => {
    const persona = await crearSocio(opciones);
    const r = await pedir(persona.token, pedido(cambios));
    expect(r.cuerpo).toEqual({ error: { codigo } });
    expect(r.estado).toBe(estado);
  });

  it("arma un PDF con solo el rango y la cadena pedidos, sin guardar copia", async () => {
    const persona = await crearSocio({ cadenas: [NORTE, SUR] });
    const registro = comida(persona, dia(2), "Guiso ficticio");
    comida(persona, dia(40), "Comida vieja ficticia");
    comida(persona, dia(2), "Comida de otra cadena", SUR);
    await foto(persona, registro, jpegDePrueba(320, 240));
    sql(`insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, peso_corporal_kg, version)
         values ('${randomUUID()}', '${persona.id}', '${NORTE}', 'prueba', 'Piernas 🦵 ficticias',
                 now() - interval '3 days', now() - interval '3 days' + interval '50 minutes', 68.4, 1)`);
    const objetosAntes = sql("select count(*) from storage.objects");

    const r = await pedir(persona.token, pedido());
    expect(r.estado).toBe(200);
    expect(r.encabezados.get("content-type")).toBe("application/pdf");
    expect(r.encabezados.get("cache-control")).toBe("no-store");
    expect(r.encabezados.get("content-disposition")).toBe(`attachment; filename="informe-${dia(27)}-a-${dia(0)}.pdf"`);
    expect(r.bytes.subarray(0, 5).toString()).toBe("%PDF-");

    const texto = textoDelPdf(r.bytes);
    expect(texto).toContain("Informe de alimentación y entrenamiento");
    expect(texto).toContain("Ana Ficticia");
    expect(texto).toContain("Cadena Norte");
    expect(texto).toContain("Contiene datos de salud.");
    expect(texto).toContain("Guiso ficticio");
    expect(texto).toContain("Piernas");
    expect(texto).toContain("68,4");
    expect(texto).toContain(corta(dia(2)));
    expect(texto).not.toContain("Comida vieja ficticia");
    expect(texto).not.toContain("Comida de otra cadena");
    expect(texto).not.toContain("nota secreta");
    expect(texto).not.toContain("@ejemplo.test");
    const paginas = Number(texto.match(/página 1 de (\d+)/)?.[1]);
    expect(paginas).toBeGreaterThan(1);
    expect(texto).toContain(`página ${paginas} de ${paginas}`);
    expect(r.bytes.toString("latin1")).toContain("/DCTDecode");
    expect(sql("select count(*) from storage.objects")).toBe(objetosAntes);
  });

  it("sin registro nutricional lo avisa y no incluye comidas", async () => {
    const persona = await crearSocio({ permisos: ["compartir_profesional"] });
    comida(persona, dia(1), "Guiso oculto");
    sql(`insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, version)
         values ('${randomUUID()}', '${persona.id}', '${NORTE}', 'prueba', 'Empuje ficticio',
                 now() - interval '1 day', now() - interval '1 day' + interval '40 minutes', 1)`);
    const r = await pedir(persona.token, pedido());
    expect(r.estado).toBe(200);
    const texto = textoDelPdf(r.bytes);
    expect(texto).toContain("Empuje ficticio");
    expect(texto).toContain("no tiene activo el registro nutricional");
    expect(texto).not.toContain("Guiso oculto");
  });

  it("incluye como máximo 60 fotos y dice cuántas quedaron afuera, con fotos como las que sube la app", async () => {
    const persona = await crearSocio();
    // ~300 KB: lo que pesa una foto reducida por la app.
    const base = jpegDePrueba(1280, 960);
    const grande = new Uint8Array(300 * 1024);
    grande.set(base);
    for (let i = 0; i < 62; i += 1) {
      const registro = comida(persona, dia(i % 28), `Plato ${i}`);
      await foto(persona, registro, grande);
    }
    const r = await pedir(persona.token, pedido({ secciones: ["comidas", "fotos"] }));
    expect(r.estado).toBe(200);
    expect(textoDelPdf(r.bytes)).toContain("quedaron afuera 2.");
    expect(r.bytes.toString("latin1").split("/DCTDecode")).toHaveLength(61);
  }, 180_000);

  it("corta las fotos a los 20 MB, aunque sean del máximo del bucket", async () => {
    const persona = await crearSocio();
    const pesada = new Uint8Array(2 * 1024 * 1024);
    pesada.set(jpegDePrueba(1280, 960));
    for (let i = 0; i < 14; i += 1) await foto(persona, comida(persona, dia(i), `Plato ${i}`), pesada);
    const r = await pedir(persona.token, pedido({ secciones: ["comidas", "fotos"] }));
    expect(r.estado).toBe(200);
    expect(textoDelPdf(r.bytes)).toContain("Se incluyen las 10 fotos más recientes; quedaron afuera 4.");
    expect(r.bytes.toString("latin1").split("/DCTDecode")).toHaveLength(11);
  }, 180_000);

  it("frena el sexto informe en una hora", async () => {
    const persona = await crearSocio();
    comida(persona, dia(1), "Guiso ficticio");
    for (let i = 0; i < 5; i += 1) expect((await pedir(persona.token, pedido())).estado).toBe(200);
    const r = await pedir(persona.token, pedido());
    expect(r.estado).toBe(429);
    expect(r.cuerpo).toEqual({ error: { codigo: "DEMASIADOS_PEDIDOS" } });
  });
});
