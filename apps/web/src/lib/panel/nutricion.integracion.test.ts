import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { falloDe } from "@/lib/invitaciones/nucleo";
import { configurarEnviador } from "@/lib/mails-config";
import { listarEquipo, quitarDeSede, sumarAlEquipo, type BaseDelEquipo } from "./equipo";
import {
  buscarAlimentos,
  dietaParaEditar,
  estadoDeDieta,
  fichaDeNutricion,
  guardarDieta,
  guardarMetas,
  listarSocios,
  publicarDieta,
  quitarDieta,
  resumenDeNutricion,
} from "./nutricion";

/**
 * C-55 (tareas 3.2 a 3.4): el nutricionista desde el panel contra la Supabase local real, sin mocks.
 * Crea su cuenta con la service role y borra lo que arma.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const CENTRO = "c0000000-0000-4000-8000-000000000001";
const SANTIAGO = "a0000000-0000-4000-8000-000000000009";
const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
const EMAIL = "nutri.panel.c55@ejemplo.test";
const CLAVE = "Desarrollo123!";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = () => createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email, password: CLAVE });
  if (error) throw error;
  return cliente;
}

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "OK";
  } catch (e) {
    const r = falloDe(e);
    return r.ok ? "OK" : r.error;
  }
}

type Cliente = Awaited<ReturnType<typeof ingresar>>;
let jefe: Cliente;
let nutri: Cliente;
let socio: Cliente;
let nutriId = "";

async function limpiar() {
  const a = admin();
  await a.from("dieta").delete().eq("socio_id", SANTIAGO);
  await a.from("vinculo_nutricionista").delete().eq("socio_id", SANTIAGO);
  await a.from("meta_nutricional").delete().eq("usuario_id", SANTIAGO).eq("origen", "profesional");
  await a.from("notificacion").delete().eq("usuario_id", SANTIAGO).in("tipo", ["dieta", "meta_nutricionista"]);
  await a.from("consentimiento").delete().eq("usuario_id", SANTIAGO).eq("tipo", "compartir_nutricionista");
  const { data } = await a.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data.users.filter((x) => x.email === EMAIL)) await a.auth.admin.deleteUser(u.id);
}

beforeAll(async () => {
  if (!CLAVE_SERVICIO) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY para preparar los datos");
  await limpiar();
  jefe = await ingresar("jefe.norte@ejemplo.test");
  const base: BaseDelEquipo = {
    supabase: jefe,
    enviador: () => configurarEnviador({ NODE_ENV: "development", MAILPIT_URL: MAILPIT }),
    sitioUrl: "http://localhost:3000",
    crearUsuario: async ({ email, nombre, apellido }) => {
      const { data, error } = await admin().auth.admin.createUser({ email, password: CLAVE, email_confirm: true, user_metadata: { nombre, apellido } });
      if (error) throw error;
      return data.user.id;
    },
  };
  nutriId = (await sumarAlEquipo(base, NORTE, { nombre: "Nadia Nutrición", email: EMAIL, rol: "nutricionista", sedeId: CENTRO })).usuarioId;
  nutri = await ingresar(EMAIL);
  socio = await ingresar("socio.centro@ejemplo.test");
});

afterAll(limpiar);

describe("Requirement: El equipo incluye nutricionistas", () => {
  it("figura en el equipo con su rol y su sede", async () => {
    const equipo = await listarEquipo(jefe, NORTE);
    expect(equipo.find((p) => p.usuarioId === nutriId)).toMatchObject({ rol: "nutricionista" });
  });
});

describe("Requirement: El nutricionista trabaja solo con quien lo eligió", () => {
  it("antes de que lo elijan no ve a nadie", async () => {
    expect(await listarSocios(nutri, NORTE)).toEqual([]);
    expect((await fichaDeNutricion(nutri, NORTE, SANTIAGO)).resultado).toBe("NO_DISPONIBLE");
  });

  it("con el socio vinculado arma, guarda, publica y quita la dieta", async () => {
    for (const p_tipo of ["registro_nutricional", "compartir_nutricionista"] as const) {
      await socio.rpc("otorgar_consentimiento", { p_gimnasio: NORTE, p_tipo, p_version: "v-prueba-c55" });
    }
    const elegido = await socio.rpc("elegir_nutricionista", { p_gimnasio: NORTE, p_nutricionista: nutriId });
    expect(elegido.error).toBeNull();

    const socios = await listarSocios(nutri, NORTE);
    expect(socios.map((s) => s.socio_id)).toEqual([SANTIAGO]);
    expect(estadoDeDieta(socios[0]!)).toBe("sin");
    expect(resumenDeNutricion(socios)).toEqual({ socios: 1, sinDieta: 1, borradores: 0 });
    expect((await fichaDeNutricion(nutri, NORTE, SANTIAGO)).resultado).toBe("OK");

    const [alimento] = await buscarAlimentos(nutri, NORTE, "arroz");
    expect(alimento?.ambito).toBe("global");

    expect((await dietaParaEditar(nutri, NORTE, SANTIAGO)).version).toBe(0);
    const dieta = {
      nombre: "Plan de prueba",
      indicaciones: "",
      items: [
        {
          dia: 1, momento: "almuerzo", alimentoId: alimento!.id, porcionId: null, porcionNombre: null, porcionGramos: null,
          cantidadPorciones: null, gramos: 150, cantidadTexto: null, nombre: alimento!.nombre, kcal: 0, proteinasG: 0,
          carbohidratosG: 0, grasasG: 0, nota: null,
        },
      ],
    };
    expect(await codigoDe(guardarDieta(nutri, NORTE, SANTIAGO, { ...dieta, nombre: " " }, 0))).toBe("DATOS_INVALIDOS");
    expect(await guardarDieta(nutri, NORTE, SANTIAGO, dieta, 0)).toBe(1);
    expect(await codigoDe(guardarDieta(nutri, NORTE, SANTIAGO, dieta, 0))).toBe("DIETA_CAMBIADA");
    expect(estadoDeDieta((await listarSocios(nutri, NORTE))[0]!)).toBe("borrador");
    await publicarDieta(nutri, NORTE, SANTIAGO, 1);
    const guardada = await dietaParaEditar(nutri, NORTE, SANTIAGO);
    expect(guardada.items[0]?.kcal).toBeGreaterThan(0);
    expect(estadoDeDieta((await listarSocios(nutri, NORTE))[0]!)).toBe("publicada");
    await quitarDieta(nutri, NORTE, SANTIAGO);
    expect(estadoDeDieta((await listarSocios(nutri, NORTE))[0]!)).toBe("sin");
  });

  it("cambia las metas y aparecen en la ficha", async () => {
    expect(await codigoDe(guardarMetas(nutri, NORTE, SANTIAGO, { objetivo: "mantener", metas: [] }))).toBe("DATOS_INVALIDOS");
    await guardarMetas(nutri, NORTE, SANTIAGO, {
      objetivo: "mantener",
      metas: [{ tipoDia: "todos", kcal: 2100, proteinasG: 130, carbohidratosG: 240, grasasG: 65, aguaMl: null }],
    });
    const ficha = await fichaDeNutricion(nutri, NORTE, SANTIAGO);
    expect(ficha.resultado === "OK" ? ficha.metas.at(-1)?.kcal : null).toBe(2100);
  });

  it("al quitarlo de su única sede deja de ver al socio", async () => {
    await quitarDeSede(jefe, "nutricionista", nutriId, CENTRO);
    expect((await fichaDeNutricion(nutri, NORTE, SANTIAGO)).resultado).toBe("NO_DISPONIBLE");
  });
});
