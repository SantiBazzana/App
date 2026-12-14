import { createClient } from "@supabase/supabase-js";
import { crearEnviadorEnMemoria, type Database, type EnviadorDeMails } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { atenderPedido, type DependenciasDelPedido } from "./pedido";
import { pedirPorEmail, responderPedido, revocarPorTutor, verAutorizacion, verPedido, type BaseDelTutor } from "./servicio";

/**
 * C-52: el pedido por email y la respuesta del tutor contra la Supabase local real, sin mocks de la
 * base. Las reglas (quién puede, límites, vencimiento) las prueba pgTAP (620); acá, que el servicio
 * arma los enlaces, manda los mails y traduce los errores.
 *
 *   pnpm --filter web test:integracion   (con SUPABASE_SERVICE_ROLE_KEY local)
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SITIO = "https://sitio.ejemplo.test";

const servicio = () => createClient<Database>(URL, CLAVE_SERVICIO, { auth: { persistSession: false, autoRefreshToken: false } });

async function idDe(email: string): Promise<string> {
  const { data, error } = await servicio().auth.admin.listUsers({ perPage: 200 });
  if (error) throw error;
  const id = data.users.find((u) => u.email === email)?.id;
  if (!id) throw new Error(`Falta ${email} en el seed`);
  return id;
}

function base(enviador: EnviadorDeMails | null = crearEnviadorEnMemoria()): BaseDelTutor {
  return {
    supabase: servicio(),
    enviador: () => (enviador ? { ok: true, valor: enviador } : { ok: false, error: "MAILS_SIN_CONFIGURAR" }),
    sitioUrl: SITIO,
  };
}

const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";

/** Como la ruta: el usuario sale del token con la clave pública. */
function dependencias(b: BaseDelTutor | null): DependenciasDelPedido {
  const anonimo = createClient<Database>(URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
  return { usuarioDe: async (jwt) => (await anonimo.auth.getUser(jwt)).data.user?.id ?? null, base: () => b };
}

const peticion = (jwt: string | null, cuerpo: unknown) =>
  new Request("http://panel.test/api/tutor/pedido", {
    method: "POST",
    headers: { "content-type": "application/json", ...(jwt ? { authorization: `Bearer ${jwt}` } : {}) },
    body: JSON.stringify(cuerpo),
  });

async function sesionDe(email: string): Promise<string> {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await cliente.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return data.session.access_token;
}

async function respuestaDe(r: Response) {
  return { estado: r.status, cuerpo: (await r.json()) as Record<string, string> };
}

const enlaceDe = (texto: string) => texto.match(/https:\/\/sitio\.ejemplo\.test\/autorizar\/(?:revocar\/)?([\w-]+)/)?.[1] ?? "";
const respuesta = { nombre: "Laura García", vinculo: "madre", declara: true, ip: "10.0.0.1", userAgent: "Navegador" } as const;

describe.skipIf(!CLAVE_SERVICIO)("Autorización del tutor (contra la base local)", () => {
  // Deja al menor como en el seed y devuelve los envíos del día.
  async function limpiar() {
    const menor = await idDe("socio.menor@ejemplo.test");
    for (const tabla of ["pedido_autorizacion_tutor", "autorizacion_tutor"] as const) {
      const { error } = await servicio().from(tabla).delete().eq("usuario_id", menor);
      if (error) throw error;
    }
  }
  beforeAll(limpiar);
  afterAll(limpiar);

  it("sin mails configurados no crea el pedido", async () => {
    const usuarioId = await idDe("socio.menor@ejemplo.test");
    const r = await pedirPorEmail(base(null), { usuarioId, gimnasioId: NORTE, email: "tutora@ejemplo.test" });
    expect(r).toMatchObject({ ok: false, error: "MAILS_SIN_CONFIGURAR", estado: 500 });
  });

  it("si el mail no sale, el enlace no queda vivo", async () => {
    const usuarioId = await idDe("socio.menor@ejemplo.test");
    let enlace = "";
    const roto: EnviadorDeMails = {
      enviar: async (mails) => {
        enlace = enlaceDe(mails[0]?.texto ?? "");
        return mails.map(() => ({ ok: false, error: "rechazado" }) as const);
      },
    };
    const r = await pedirPorEmail(base(roto), { usuarioId, gimnasioId: NORTE, email: "tutora@ejemplo.test" });
    expect(r).toMatchObject({ ok: false, error: "MAIL_RECHAZADO" });
    expect(await verPedido(base(), enlace)).toBeNull();
  });

  it("la ruta exige una sesión válida y datos válidos", async () => {
    const cuerpo = { gimnasioId: NORTE, email: "tutora@ejemplo.test" };
    for (const jwt of [null, "no-es-un-token"]) {
      expect(await respuestaDe(await atenderPedido(peticion(jwt, cuerpo), dependencias(base())))).toEqual({ estado: 401, cuerpo: { error: "SIN_SESION" } });
    }
    const jwt = await sesionDe("socio.menor@ejemplo.test");
    expect(await respuestaDe(await atenderPedido(peticion(jwt, { ...cuerpo, email: "x" }), dependencias(base())))).toEqual({
      estado: 400,
      cuerpo: { error: "EMAIL_INVALIDO" },
    });
    expect(await respuestaDe(await atenderPedido(peticion(jwt, cuerpo), dependencias(null)))).toEqual({
      estado: 500,
      cuerpo: { error: "SERVICIO_SIN_CONFIGURAR" },
    });
    expect(await respuestaDe(await atenderPedido(peticion(jwt, cuerpo), dependencias(base(null))))).toEqual({
      estado: 500,
      cuerpo: { error: "MAILS_SIN_CONFIGURAR" },
    });
    const ajeno = await sesionDe("socio.centro@ejemplo.test");
    expect((await respuestaDe(await atenderPedido(peticion(ajeno, cuerpo), dependencias(base())))).cuerpo).toEqual({ error: "NO_ES_MENOR" });
  });

  it("pedido, autorización, confirmación y revocación", async () => {
    const usuarioId = await idDe("socio.menor@ejemplo.test");
    const bandeja = crearEnviadorEnMemoria();
    const b = base(bandeja);
    const pedido = await pedirPorEmail(b, { usuarioId, gimnasioId: NORTE, email: "tutora@ejemplo.test" });
    expect(pedido.ok).toBe(true);
    const token = enlaceDe(bandeja.enviados[0]?.texto ?? "");
    expect(token.length).toBeGreaterThanOrEqual(40);

    const visto = await verPedido(b, token);
    expect(visto).toMatchObject({ nombre: "Mateo", inicial: "S" });
    expect(visto?.marca.nombreCadena).toBeTruthy();

    expect(await responderPedido(b, token, { ...respuesta, autoriza: true })).toEqual({ resultado: "AUTORIZADO", nombre: "Mateo", mailEnviado: true, urlRevocar: null });
    const revocacion = enlaceDe(bandeja.enviados[1]?.texto ?? "");
    expect(bandeja.enviados[1]?.para).toBe("tutora@ejemplo.test");
    expect(revocacion).not.toBe(token);
    expect(await responderPedido(b, token, { ...respuesta, autoriza: true })).toEqual({ resultado: "ENLACE_INVALIDO" });

    expect(await verAutorizacion(b, revocacion)).toMatchObject({ nombre: "Mateo" });
    expect(await revocarPorTutor(b, revocacion)).toBe(true);
    expect(await verAutorizacion(b, revocacion)).toBeNull();
  });
});
