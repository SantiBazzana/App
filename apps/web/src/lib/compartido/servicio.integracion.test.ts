import { createClient } from "@supabase/supabase-js";
import { versionVigente, type Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { abrirEnlace } from "./servicio";

/**
 * C-31: abrir un enlace contra la Supabase local real. Las reglas (alcance, cortes, límites) las prueba
 * pgTAP (630); acá, que el servicio hashea igual que la base, arma el informe y traduce los resultados.
 *
 *   pnpm --filter web test:integracion   (con SUPABASE_SERVICE_ROLE_KEY local)
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

const hace = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10);

describe.skipIf(!CLAVE_SERVICIO)("Enlace compartido (contra la base local)", () => {
  const servicio = () => createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);
  const socio = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  let token = "";
  let id = "";
  const origen = `prueba-${Date.now()}`;

  beforeAll(async () => {
    const sesion = await socio.auth.signInWithPassword({ email: "socio.centro@ejemplo.test", password: "Desarrollo123!" });
    if (sesion.error) throw sesion.error;
    const consentimiento = await socio.rpc("otorgar_consentimiento", {
      p_gimnasio: NORTE,
      p_tipo: "compartir_profesional",
      p_version: versionVigente("compartir_profesional"),
    });
    if (consentimiento.error) throw consentimiento.error;
    const creado = await socio.rpc("crear_enlace_compartido", {
      p_gimnasio: NORTE,
      p_desde: hace(60),
      p_hasta: hace(1),
      p_secciones: ["entrenamientos", "peso"],
      p_dias: 7,
    });
    if (creado.error) throw creado.error;
    ({ token, id } = creado.data as { token: string; id: string });
  });

  afterAll(async () => {
    await socio.rpc("retirar_consentimiento", { p_gimnasio: NORTE, p_tipo: "compartir_profesional" });
  });

  it("abre el enlace y arma el informe con la marca de la cadena", async () => {
    const enlace = await abrirEnlace(servicio(), token, origen);
    expect(enlace.estado).toBe("ok");
    if (enlace.estado !== "ok") return;
    expect(enlace.marca.nombreCadena).toBe("Cadena Norte");
    expect(enlace.informe.entrenamientos.length).toBeGreaterThan(0);
    expect(enlace.informe.dias).toEqual([]);
    expect(enlace.datos).not.toHaveProperty("comidas");
  });

  it("un token que no tiene nuestra forma no llega a la base", async () => {
    expect(await abrirEnlace(servicio(), "../../etc", origen)).toEqual({ estado: "no_disponible" });
  });

  it("deja de abrir apenas se revoca", async () => {
    const revocado = await socio.rpc("revocar_enlace_compartido", { p_id: id });
    expect(revocado.error).toBeNull();
    expect(await abrirEnlace(servicio(), token, origen)).toEqual({ estado: "no_disponible" });
  });

});
