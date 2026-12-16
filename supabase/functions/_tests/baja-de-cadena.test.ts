import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import { avanceBorradoSchema, type AvanceBorrado } from "../../../packages/shared/src/plataforma/baja-cadena";

/**
 * C-54: `exportar-cadena` y `borrar-cadena` contra la Supabase local real (regla dura 8).
 *
 * Cada corrida crea su propia cadena, con datos ficticios, y la borra entera. No toca las del seed
 * más que para comprobar que quien está en dos cadenas conserva lo de la otra.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const CONTRASENA = "Desarrollo123!";
const SUR = "b0000000-0000-4000-8000-000000000002";
const corrida = Date.now().toString(36);

const opcionesCliente = { auth: { persistSession: false, autoRefreshToken: false } };

function admin() {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  return createClient<Database>(URL, CLAVE_SERVICIO, opcionesCliente);
}

function sql(consulta: string): string {
  return execFileSync("docker", ["exec", CONTENEDOR_DB, "psql", "-U", "postgres", "-qAtc", consulta], {
    encoding: "utf8",
  }).trim();
}

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, opcionesCliente);
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: CONTRASENA });
  if (error) throw error;
  return { cliente, token: data.session.access_token };
}

async function crearPersona(nombre: string, gimnasios: string[], rol: "socio" | "jefe_admin" = "socio") {
  const email = `${nombre}.${corrida}@ejemplo.test`;
  const { data, error } = await admin().auth.admin.createUser({
    email,
    password: CONTRASENA,
    email_confirm: true,
    user_metadata: { nombre: "Persona", apellido: nombre },
  });
  if (error) throw error;
  for (const gimnasio of gimnasios) {
    const { error: errorMembresia } = await admin()
      .from("membresia")
      .insert({ usuario_id: data.user.id, gimnasio_id: gimnasio, rol });
    if (errorMembresia) throw errorMembresia;
  }
  return { id: data.user.id, email };
}

async function llamar(funcion: string, token: string | null, gimnasioId: string) {
  const respuesta = await fetch(`${URL}/functions/v1/${funcion}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: CLAVE_PUBLICA,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ gimnasioId }),
  });
  return { estado: respuesta.status, cuerpo: (await respuesta.json()) as Record<string, unknown> };
}

async function subir(bucket: string, ruta: string, tipo = "image/jpeg") {
  const { error } = await admin()
    .storage.from(bucket)
    .upload(ruta, new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: tipo }), { contentType: tipo });
  if (error) throw error;
}

describe("baja de una cadena (C-54)", () => {
  it("exporta lo del gimnasio y después borra todo, sin tocar a quien está en otra cadena", async () => {
    const slug = `c54-${corrida}`;
    const cadena = randomUUID();
    sql(`insert into public.gimnasio (id, nombre, slug) values ('${cadena}', 'Cadena Temporal', '${slug}')`);
    const sede = sql(
      `insert into public.sede (gimnasio_id, nombre, direccion) values ('${cadena}', 'Única', 'Calle Ficticia 1') returning id`,
    );
    const jefe = await crearPersona("jefe", [cadena], "jefe_admin");
    const solo = await crearPersona("solo", [cadena]);
    const dos = await crearPersona("dos", [cadena, SUR]);
    const entrenamiento = randomUUID();
    sql(`insert into public.entrenamiento (id, usuario_id, gimnasio_id, dispositivo_id, titulo, inicio, fin, volumen_kg,
           series_total, version, foto_path, sede_id)
         values ('${entrenamiento}', '${solo.id}', '${cadena}', 'test', 'Pierna', now() - interval '2 days',
           now() - interval '2 days' + interval '1 hour', 100, 1, 1, '${solo.id}/${entrenamiento}/foto.jpg', '${sede}')`);
    await subir("fotos-entreno", `${solo.id}/${entrenamiento}/foto.jpg`);
    await subir("marcas", `${cadena}/logo-1.png`, "image/png");

    const superadmin = await ingresar("superadmin@ejemplo.test");
    const elJefe = await ingresar(jefe.email);

    // Con la cadena activa no hay exportación ni borrado.
    expect((await llamar("exportar-cadena", superadmin.token, cadena)).estado).toBe(409);
    expect((await llamar("borrar-cadena", superadmin.token, cadena)).cuerpo).toEqual({
      error: { codigo: "BORRADO_NO_INICIADO" },
    });
    const baja = await superadmin.cliente.rpc("admin_plataforma_dar_de_baja_cadena", { p_gimnasio: cadena, p_slug: slug });
    expect(baja.error).toBeNull();

    expect((await llamar("exportar-cadena", null, cadena)).estado).toBe(401);
    expect((await llamar("exportar-cadena", elJefe.token, cadena)).estado).toBe(403);
    const exportado = await llamar("exportar-cadena", superadmin.token, cadena);
    expect(exportado.estado).toBe(200);
    expect(exportado.cuerpo.nombreArchivo).toBe(`${slug}-${new Date().toISOString().slice(0, 10)}.zip`);
    expect(exportado.cuerpo.cantidades).toMatchObject({ sedes: 1, personal: 1, socios: 2 });
    const zip = await (await fetch(String(exportado.cuerpo.url))).text();
    expect(zip.startsWith("PK")).toBe(true);
    expect(zip).toContain(`Persona solo;${solo.email};socio`);
    expect(zip).toContain("metricas.csv");
    expect(zip).not.toContain("Pierna");

    // Durante el plazo el socio puede llevarse lo suyo.
    const elSocio = await ingresar(solo.email);
    expect((await llamar("exportar-mis-datos", elSocio.token, cadena)).estado).toBe(200);

    // Vence el plazo y se inicia.
    sql(`update public.gimnasio set baja_en = now() - interval '31 days' where id = '${cadena}'`);
    const inicio = await superadmin.cliente.rpc("admin_plataforma_iniciar_borrado", { p_gimnasio: cadena, p_slug: slug });
    expect(inicio.error).toBeNull();
    expect((await llamar("borrar-cadena", elJefe.token, cadena)).estado).toBe(403);

    const etapas: string[] = [];
    let avance: AvanceBorrado | null = null;
    for (let paso = 0; paso < 12 && avance?.etapa !== "terminado"; paso += 1) {
      const respuesta = await llamar("borrar-cadena", superadmin.token, cadena);
      expect(respuesta.estado).toBe(200);
      avance = avanceBorradoSchema.parse(respuesta.cuerpo);
      etapas.push(avance.etapa);
    }
    expect(etapas.at(-1)).toBe("terminado");
    expect(avance?.cuentasBorradas).toBe(avance?.cuentasTotal);
    // Repetir después de terminar no hace nada.
    expect((await llamar("borrar-cadena", superadmin.token, cadena)).estado).toBe(200);

    expect(sql(`select count(*) from auth.users where id in ('${jefe.id}', '${solo.id}')`)).toBe("0");
    expect(sql(`select count(*) from public.membresia where usuario_id = '${dos.id}' and gimnasio_id = '${SUR}'`)).toBe("1");
    expect(sql(`select count(*) from storage.objects where name like '%${cadena}%' or name like '${solo.id}/%' or name like '%/${cadena}/%'`)).toBe("0");
    expect(sql(`select estado from public.gimnasio where id = '${cadena}'`)).toBe("borrada");

    const { error: errorLimpieza } = await admin().auth.admin.deleteUser(dos.id);
    // La de dos cadenas la creó el test: se la saca para no dejar basura.
    if (errorLimpieza) sql(`delete from public.membresia where usuario_id = '${dos.id}'`);
  });
});
