import { createClient } from "@supabase/supabase-js";
import {
  crearEnviadorEnMemoria,
  type Database,
  type EnviadorDeMails,
  type SeccionProfesional,
} from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { invitar, reenviar, type BaseDelProfesional } from "./invitar";
import { atenderInvitacion } from "./pedido";

/**
 * C-33: la invitación a un profesional contra la Supabase local real, sin mocks de la base. Las reglas
 * (consentimientos, límites, menores) las prueba pgTAP (660); acá, que el servicio crea la identidad,
 * arma el enlace, manda el mail y marca el envío.
 *
 *   pnpm --filter web test:integracion   (con SUPABASE_SERVICE_ROLE_KEY local)
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const CLAVE_PUBLICA =
  process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SITIO = "https://sitio.ejemplo.test";
const NUEVO = "nutri.integracion@ejemplo.test";

const opciones = { auth: { persistSession: false, autoRefreshToken: false } } as const;
const servicio = () => createClient<Database>(URL, CLAVE_SERVICIO, opciones);

async function idDe(email: string): Promise<string | undefined> {
  const { data, error } = await servicio().auth.admin.listUsers({ perPage: 200 });
  if (error) throw error;
  return data.users.find((u) => u.email === email)?.id;
}

async function sesionDe(email: string): Promise<string> {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, opciones);
  const { data, error } = await cliente.auth.signInWithPassword({
    email,
    password: "Desarrollo123!",
  });
  if (error) throw error;
  return data.session.access_token;
}

function base(enviador: EnviadorDeMails | null): BaseDelProfesional {
  return {
    supabase: servicio(),
    comoUsuario: (jwt) =>
      createClient<Database>(URL, CLAVE_PUBLICA, {
        ...opciones,
        global: { headers: { Authorization: `Bearer ${jwt}` } },
      }),
    enviador: () =>
      enviador ? { ok: true, valor: enviador } : { ok: false, error: "MAILS_SIN_CONFIGURAR" },
    sitioUrl: SITIO,
  };
}

const pedido = {
  gimnasioId: NORTE,
  email: NUEVO,
  secciones: ["comidas", "peso"] as SeccionProfesional[],
  historialDesde: "2026-10-01",
  puedeEditarMetas: true,
  dias: 90 as 30 | 90 | 180,
};

describe.skipIf(!CLAVE_SERVICIO)("Invitar a un profesional (contra la base local)", () => {
  let socio: string;
  let jwt: string;

  async function limpiar() {
    const s = servicio();
    await s.from("acceso_profesional").delete().eq("socio_id", socio);
    await s.from("invitacion_profesional").delete().eq("socio_id", socio);
    const nuevo = await idDe(NUEVO);
    if (nuevo) await s.auth.admin.deleteUser(nuevo);
  }

  beforeAll(async () => {
    socio = (await idDe("socio.centro@ejemplo.test")) ?? "";
    jwt = await sesionDe("socio.centro@ejemplo.test");
    await servicio()
      .from("perfil_cadena")
      .update({ fecha_nacimiento: "1990-05-05" })
      .eq("usuario_id", socio)
      .eq("gimnasio_id", NORTE);
    const usuario = base(null).comoUsuario(jwt);
    for (const tipo of ["compartir_profesional", "registro_nutricional"] as const) {
      const r = await usuario.rpc("otorgar_consentimiento", {
        p_gimnasio: NORTE,
        p_tipo: tipo,
        p_version: "v1",
      });
      if (r.error) throw r.error;
    }
    await limpiar();
  });
  afterAll(limpiar);

  it("crea la identidad, manda el mail con el enlace y marca la invitación como enviada", async () => {
    const enviador = crearEnviadorEnMemoria();
    const r = await invitar(base(enviador), jwt, pedido);
    expect(r.ok).toBe(true);
    expect(r.ok && r.valor.enviada).toBe(true);

    expect(await idDe(NUEVO)).toBeTruthy();
    expect(enviador.enviados).toHaveLength(1);
    const mail = enviador.enviados[0];
    expect(mail?.para).toBe(NUEVO);
    expect(mail?.asunto).toMatch(/te invitó a ver su registro/);
    expect(mail?.texto).toMatch(
      /https:\/\/sitio\.ejemplo\.test\/profesional\/invitacion\/[\w-]{43}/,
    );
    expect(mail?.texto).toContain("comidas y agua y peso corporal");
    expect(mail?.texto).toContain("editar tus metas");

    const { data } = await base(null)
      .comoUsuario(jwt)
      .rpc("mis_profesionales", { p_gimnasio: NORTE });
    const lista = data as { invitaciones: { email: string; enviadaEn: string | null }[] };
    expect(lista.invitaciones.find((i) => i.email === NUEVO)?.enviadaEn).not.toBeNull();
  });

  it("si el mail falla, la invitación queda sin enviar y se puede reenviar con un enlace nuevo", async () => {
    await limpiar();
    const fallido: EnviadorDeMails = {
      enviar: async (mails) => mails.map(() => ({ ok: false as const, error: "caído" })),
    };
    const r = await invitar(base(fallido), jwt, pedido);
    expect(r.ok && r.valor.enviada).toBe(false);
    const id = r.ok ? r.valor.id : "";

    const enviador = crearEnviadorEnMemoria();
    const de = await reenviar(base(enviador), jwt, id);
    expect(de.ok && de.valor.enviada).toBe(true);
    expect(enviador.enviados).toHaveLength(1);
  });

  it("no crea la identidad ni manda nada si la base rechaza el pedido", async () => {
    await limpiar();
    const enviador = crearEnviadorEnMemoria();
    const r = await invitar(base(enviador), jwt, { ...pedido, dias: 45 as 30 });
    expect(r).toMatchObject({ ok: false, error: "DATOS_INVALIDOS" });
    const sinFecha = await invitar(base(enviador), jwt, {
      ...pedido,
      email: "socio.centro@ejemplo.test",
    });
    expect(sinFecha).toMatchObject({ ok: false, error: "EMAIL_PROPIO" });
    expect(enviador.enviados).toHaveLength(0);
    expect(await idDe(NUEVO)).toBeUndefined();
  });

  it("sin mails configurados no crea la invitación", async () => {
    await limpiar();
    const r = await invitar(base(null), jwt, pedido);
    expect(r).toMatchObject({ ok: false, error: "MAILS_SIN_CONFIGURAR" });
    const { data } = await servicio()
      .from("invitacion_profesional")
      .select("id")
      .eq("socio_id", socio);
    expect(data).toHaveLength(0);
  });

  it("a un email que ya tiene cuenta no le crea otra", async () => {
    await limpiar();
    const antes = await idDe("profesional@ejemplo.test");
    const enviador = crearEnviadorEnMemoria();
    const r = await invitar(base(enviador), jwt, { ...pedido, email: "profesional@ejemplo.test" });
    expect(r.ok).toBe(true);
    expect(await idDe("profesional@ejemplo.test")).toBe(antes);
    await limpiar();
  });
});

describe.skipIf(!CLAVE_SERVICIO)("POST /api/profesional/invitar", () => {
  const anonimo = () => createClient<Database>(URL, CLAVE_PUBLICA, opciones);
  const deps = (b: BaseDelProfesional | null) => ({
    hayUsuario: async (jwt: string) => Boolean((await anonimo().auth.getUser(jwt)).data.user),
    base: () => b,
  });
  const peticion = (jwt: string | null, cuerpo: unknown) =>
    new Request("http://panel.test/api/profesional/invitar", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(jwt ? { authorization: `Bearer ${jwt}` } : {}),
      },
      body: JSON.stringify(cuerpo),
    });

  it("sin sesión responde 401", async () => {
    const r = await atenderInvitacion(
      peticion(null, { accion: "invitar", ...pedido }),
      deps(base(crearEnviadorEnMemoria())),
    );
    expect(r.status).toBe(401);
  });

  it("un email inválido responde 400 EMAIL_INVALIDO", async () => {
    const jwt = await sesionDe("socio.centro@ejemplo.test");
    const r = await atenderInvitacion(
      peticion(jwt, { accion: "invitar", ...pedido, email: "nutri" }),
      deps(base(crearEnviadorEnMemoria())),
    );
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ error: "EMAIL_INVALIDO" });
  });

  it("sin clave de servicio responde 500 sin tocar nada", async () => {
    const jwt = await sesionDe("socio.centro@ejemplo.test");
    const r = await atenderInvitacion(peticion(jwt, { accion: "invitar", ...pedido }), deps(null));
    expect(r.status).toBe(500);
  });
});
