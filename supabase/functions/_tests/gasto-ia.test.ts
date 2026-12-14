import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../../../packages/shared/src/database.types";
import { rutaFotoComida } from "../../../packages/shared/src/fotos-comida/esquemas";
import { costoPedidoUsd, type ProveedorVision } from "../../../packages/shared/src/ia-fotos/analisis";
import { jpegDePrueba } from "../../../packages/shared/src/ia-fotos/pruebas";
import { type AnalisisIa, procesarAnalisis } from "../_compartido/vision/procesar";

/**
 * fix-costo-ia-borrado-foto (D4): el gasto queda aunque la foto se borre mientras el modelo
 * responde. Corre `procesarAnalisis` en este proceso (así prueba el código de este árbol) contra la
 * Supabase local, sin mocks de la base; solo el proveedor del modelo es de prueba.
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const CONTENEDOR_DB = process.env.SUPABASE_CONTENEDOR_DB ?? "supabase_db_app-gimnasios";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const BUCKET = "fotos-comida";
const TOKENS_ENTRADA = 1_000_000;
const TOKENS_SALIDA = 200_000;
const corrida = Date.now().toString(36);

const admin = createClient<Database>(URL, CLAVE_SERVICIO || "sin-clave", {
  auth: { persistSession: false, autoRefreshToken: false },
});

function sql(consulta: string): string {
  return execFileSync("docker", ["exec", CONTENEDOR_DB, "psql", "-U", "postgres", "-Atc", consulta], {
    encoding: "utf8",
  }).trim();
}

const modelo = "claude-haiku-5-5";
const COSTO = costoPedidoUsd("anthropic", modelo, TOKENS_ENTRADA, TOKENS_SALIDA);

function gasto(): number {
  return Number(
    sql(`select coalesce(sum(costo_usd), 0) from privado.gasto_ia
          where gimnasio_id = '${NORTE}' and modelo = 'anthropic/${modelo}'`),
  );
}

let socio = "";
let iaAntes = "f";

async function analisisReclamado(): Promise<AnalisisIa> {
  const id = randomUUID();
  const { error: errorFila } = await admin.from("foto_comida").insert({ id, usuario_id: socio, gimnasio_id: NORTE });
  if (errorFila) throw errorFila;
  const { error: errorArchivo } = await admin.storage
    .from(BUCKET)
    .upload(rutaFotoComida(socio, NORTE, id), new Blob([jpegDePrueba(800, 600, "")], { type: "image/jpeg" }));
  if (errorArchivo) throw errorArchivo;
  const { data, error } = await admin.rpc("reservar_analisis_ia", { p_usuario: socio, p_foto: id });
  if (error) throw error;
  return data as AnalisisIa;
}

function proveedor(durante: () => Promise<void>): ProveedorVision {
  return {
    nombre: "anthropic",
    modelo,
    async pedir() {
      await durante();
      return {
        texto: JSON.stringify({ hay_comida: false, alimentos: [], ocultos_probables: [] }),
        tokensEntrada: TOKENS_ENTRADA,
        tokensSalida: TOKENS_SALIDA,
      };
    },
  };
}

beforeAll(async () => {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (ver `supabase status -o env`).");
  iaAntes = sql(`select ia_habilitada from public.gimnasio where id = '${NORTE}'`);
  sql(`update public.gimnasio set ia_habilitada = true where id = '${NORTE}'`);
  const { data, error } = await admin.auth.admin.createUser({
    email: `gasto.${corrida}@ejemplo.test`,
    password: "Desarrollo123!",
    email_confirm: true,
  });
  if (error) throw error;
  socio = data.user.id;
  sql(`insert into public.membresia (usuario_id, gimnasio_id, rol) values ('${socio}', '${NORTE}', 'socio')`);
  sql(`insert into public.consentimiento (usuario_id, gimnasio_id, tipo, version_texto)
       values ('${socio}', '${NORTE}', 'registro_nutricional', 'v-test'),
              ('${socio}', '${NORTE}', 'fotos_ia', 'v-test')`);
});

afterAll(async () => {
  const { data } = await admin.storage.from(BUCKET).list(`${socio}/${NORTE}`);
  if (data?.length) await admin.storage.from(BUCKET).remove(data.map((a) => `${socio}/${NORTE}/${a.name}`));
  const { error } = await admin.rpc("borrar_datos_titular", { p_usuario: socio, p_gimnasio: NORTE });
  if (error) throw error;
  await admin.auth.admin.deleteUser(socio);
  sql(`update public.gimnasio set ia_habilitada = '${iaAntes}' where id = '${NORTE}'`);
});

describe("gasto de IA de un intento", () => {
  it("se registra una sola vez cuando el análisis sigue existiendo", async () => {
    const analisis = await analisisReclamado();
    const antes = gasto();

    const final = await procesarAnalisis(
      admin,
      analisis,
      proveedor(async () => {}),
    );

    expect(final.estado).toBe("ok");
    expect(gasto() - antes).toBeCloseTo(COSTO, 6);
  });

  it("se registra aunque la foto se borre mientras el modelo responde", async () => {
    const analisis = await analisisReclamado();
    const antes = gasto();

    const intento = procesarAnalisis(
      admin,
      analisis,
      proveedor(async () => {
        const { error } = await admin.from("foto_comida").delete().eq("id", analisis.foto_id);
        if (error) throw error;
      }),
    );

    await expect(intento).rejects.toMatchObject({ message: "ANALISIS_INEXISTENTE" });
    expect(gasto() - antes).toBeCloseTo(COSTO, 6);
  });
});
