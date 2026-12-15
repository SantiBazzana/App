import { createClient } from "@supabase/supabase-js";
import { type Database, type MetaProfesional } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  abrirDiario,
  aceptarInvitacion,
  guardarMeta,
  habilitarDeficit,
  misSocios,
  type Cliente,
} from "./diario";

/**
 * C-33: lo que ve el profesional, contra la Supabase local real. Que cada rol vea solo lo suyo lo prueba
 * pgTAP (660); acá, que las respuestas de las RPC cumplen el contrato que lee la web y que las fotos se firman.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const CLAVE_PUBLICA =
  process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const opciones = { auth: { persistSession: false, autoRefreshToken: false } } as const;
const servicio = () => createClient<Database>(URL, CLAVE_SERVICIO, opciones);

async function como(email: string): Promise<Cliente> {
  const c = createClient<Database>(URL, CLAVE_PUBLICA, opciones);
  const { error } = await c.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return c;
}

describe.skipIf(!CLAVE_SERVICIO)("Diario del profesional (contra la base local)", () => {
  let socio: Cliente;
  let profesional: Cliente;
  let socioId: string;

  async function limpiar() {
    await servicio().from("acceso_profesional").delete().eq("socio_id", socioId);
    await servicio().from("invitacion_profesional").delete().eq("socio_id", socioId);
  }

  beforeAll(async () => {
    socio = await como("socio.centro@ejemplo.test");
    profesional = await como("profesional@ejemplo.test");
    socioId = (await socio.auth.getUser()).data.user?.id ?? "";
    await servicio()
      .from("perfil_cadena")
      .update({ fecha_nacimiento: "1990-05-05" })
      .eq("usuario_id", socioId)
      .eq("gimnasio_id", NORTE);
    for (const tipo of [
      "compartir_profesional",
      "registro_nutricional",
      "medidas_corporales",
    ] as const) {
      const r = await socio.rpc("otorgar_consentimiento", {
        p_gimnasio: NORTE,
        p_tipo: tipo,
        p_version: "v1",
      });
      if (r.error) throw r.error;
    }
    await limpiar();
  });
  afterAll(limpiar);

  async function darAcceso(secciones: string[], editar = false): Promise<string> {
    const inv = await socio.rpc("invitar_profesional", {
      p_gimnasio: NORTE,
      p_email: "profesional@ejemplo.test",
      p_secciones: secciones,
      p_historial_desde: "2026-01-01",
      p_puede_editar_metas: editar,
      p_dias: 90,
    });
    if (inv.error) throw inv.error;
    const r = await aceptarInvitacion(profesional, (inv.data as { token: string }).token);
    if (r.estado !== "ok") throw new Error(r.motivo);
    return r.accesoId;
  }

  it("el token inválido o gastado no abre nada", async () => {
    expect(await aceptarInvitacion(profesional, "corto")).toMatchObject({ estado: "invalida" });
    expect(await aceptarInvitacion(profesional, "a".repeat(43))).toMatchObject({
      estado: "invalida",
    });
  });

  it("acepta, lista al socio y abre el diario con el contrato que lee la web", async () => {
    await limpiar();
    const id = await darAcceso(["comidas", "fotos", "peso", "entrenamientos", "medidas"]);
    const lista = await misSocios(profesional);
    expect(lista.find((a) => a.accesoId === id)).toMatchObject({
      cadena: expect.any(String),
      vigente: true,
      puedeEditarMetas: false,
    });

    const d = await abrirDiario(profesional, servicio(), {
      id,
      desde: "2026-01-01",
      hasta: "2026-12-31",
    });
    expect(d.estado).toBe("ok");
    if (d.estado !== "ok") return;
    expect(d.datos.secciones).toContain("medidas");
    expect(d.datos).not.toHaveProperty("fotosProgreso");
  });

  it("sin la sección, la base no la manda", async () => {
    await limpiar();
    const id = await darAcceso(["peso"]);
    const d = await abrirDiario(profesional, servicio(), {
      id,
      desde: "2026-01-01",
      hasta: "2026-12-31",
    });
    expect(d.estado === "ok" && d.datos.comidas).toBeUndefined();
    expect(d.estado === "ok" && d.datos.medidas).toBeUndefined();
  });

  it("un acceso ajeno o inexistente es no_disponible", async () => {
    const d = await abrirDiario(profesional, servicio(), {
      id: "c0000000-0000-4000-8000-0000000000ff",
      desde: "2026-01-01",
      hasta: "2026-12-31",
    });
    expect(d.estado).toBe("no_disponible");
  });

  it("editar metas: sin permiso falla y con permiso queda con origen profesional", async () => {
    await limpiar();
    const sinPermiso = await darAcceso(["comidas"], false);
    const meta = {
      objetivo: "mantener",
      metas: [
        {
          tipoDia: "todos",
          kcal: 2100,
          proteinasG: 130,
          carbohidratosG: 240,
          grasasG: 65,
          aguaMl: 2500,
        },
      ],
    } satisfies MetaProfesional;
    expect(await guardarMeta(profesional, sinPermiso, meta)).toBe("SIN_PERMISO_METAS");

    await limpiar();
    const conPermiso = await darAcceso(["comidas"], true);
    expect(await guardarMeta(profesional, conPermiso, meta)).toBeNull();
    const d = await abrirDiario(profesional, servicio(), {
      id: conPermiso,
      desde: "2026-01-01",
      hasta: "2026-12-31",
    });
    expect(
      d.estado === "ok" &&
        d.datos.metas?.some((m) => m.origen === "profesional" && m.kcal === 2100),
    ).toBe(true);
  });

  it("habilitar el déficit solo corresponde a un menor", async () => {
    await limpiar();
    const id = await darAcceso(["comidas"], true);
    expect(await habilitarDeficit(profesional, id, true)).not.toBeNull();
  });
});
