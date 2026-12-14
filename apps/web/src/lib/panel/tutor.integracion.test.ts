import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { confirmarCodigo, autorizacionesPorTutor, revocarDesdeElPanel, verCodigo } from "./tutor";

/**
 * C-52: la recepción y la revocación desde el panel contra la Supabase local real. Quién puede y
 * cuándo lo prueba pgTAP (620); acá, que el servicio valida las respuestas y traduce los errores.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return { cliente, id: data.user.id };
}

async function limpiar() {
  const { id } = await ingresar("socio.menor@ejemplo.test");
  const servicio = createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);
  for (const tabla of ["pedido_autorizacion_tutor", "autorizacion_tutor"] as const) {
    const { error } = await servicio.from(tabla).delete().eq("usuario_id", id);
    if (error) throw error;
  }
  const { error } = await servicio.from("perfil_cadena").update({ tutor_autorizado_en: null }).eq("usuario_id", id).eq("gimnasio_id", NORTE);
  if (error) throw error;
}

const firma = { nombre: "Laura García", vinculo: "madre", declara: true };

describe.skipIf(!CLAVE_SERVICIO)("Autorización en la recepción (contra la base local)", () => {
  beforeAll(limpiar);
  afterAll(limpiar);

  it("la admin de su sede carga el código, registra la firma y después se revoca", async () => {
    const menor = await ingresar("socio.menor@ejemplo.test");
    const { data, error } = await menor.cliente.rpc("pedir_codigo_tutor", { p_gimnasio: NORTE });
    if (error) throw error;
    const codigo = data[0]?.codigo ?? "";

    const entrenador = await ingresar("entrenador.centro@ejemplo.test");
    expect(await verCodigo(entrenador.cliente, NORTE, codigo)).toMatchObject({ ok: false, error: "SIN_PERMISO", estado: 403 });
    const otraSede = await ingresar("admin.norte@ejemplo.test");
    expect(await verCodigo(otraSede.cliente, NORTE, codigo)).toMatchObject({ ok: false, error: "CODIGO_INVALIDO" });

    const admin = await ingresar("admin.centro1@ejemplo.test");
    const visto = await verCodigo(admin.cliente, NORTE, `${codigo.slice(0, 4)}-${codigo.slice(4)}`.toLowerCase());
    expect(visto).toMatchObject({ ok: true, valor: { nombre: "Mateo", sedes: expect.arrayContaining([expect.any(String)]) } });
    expect(await confirmarCodigo(admin.cliente, NORTE, codigo, { ...firma, declara: false })).toMatchObject({ ok: false, error: "FALTA_DECLARACION" });
    expect(await confirmarCodigo(admin.cliente, NORTE, codigo, { ...firma, nombre: " " })).toMatchObject({ ok: false, error: "DATOS_INVALIDOS" });
    expect(await confirmarCodigo(admin.cliente, NORTE, codigo, firma)).toMatchObject({ ok: true });

    const lista = await autorizacionesPorTutor(admin.cliente, NORTE, [menor.id]);
    expect(lista.get(menor.id)).toMatchObject({ tutor: "Laura García", vinculo: "madre", via: "recepcion", sede: expect.any(String) });
    expect((await autorizacionesPorTutor(otraSede.cliente, NORTE, [menor.id])).size).toBe(0);

    expect(await revocarDesdeElPanel(otraSede.cliente, NORTE, menor.id)).toMatchObject({ ok: false, error: "SIN_PERMISO" });
    expect(await revocarDesdeElPanel(admin.cliente, NORTE, menor.id)).toMatchObject({ ok: true });
    expect((await autorizacionesPorTutor(admin.cliente, NORTE, [menor.id])).size).toBe(0);
  });
});
