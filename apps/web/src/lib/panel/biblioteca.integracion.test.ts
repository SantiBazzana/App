import { createClient } from "@supabase/supabase-js";
import type { Database } from "@app/shared";
import { afterAll, describe, expect, it } from "vitest";
import { ErrorDeAccion } from "@/lib/invitaciones/nucleo";
import {
  borrarEjercicio,
  borrarMaquina,
  filtrosDeBiblioteca,
  guardarEjercicio,
  guardarMaquina,
  listarEjercicios,
  listarMaquinas,
  sugerirEjercicios,
  type DatosDeEjercicio,
} from "./biblioteca";

/**
 * C-38 (tarea 2.1): ejercicios y máquinas desde el panel contra la Supabase local real, sin mocks.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const SUR = "b0000000-0000-4000-8000-000000000002";
const CENTRO = "c0000000-0000-4000-8000-000000000001";
const SEDE_NORTE = "c0000000-0000-4000-8000-000000000002";
const PRESS_BANCA = "f1000000-0000-4000-8000-000000000001";
const SENTADILLA = "f1000000-0000-4000-8000-000000000002";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);
const png = () => new Blob([PNG], { type: "image/png" });
const SIN_FOTO = { archivo: null, quitar: false };

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return cliente;
}
const admin = () => createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);

const PREFIJO = `Prueba C-38 ${Date.now()}`;
const ejercicio = (nombre: string, extra: Partial<DatosDeEjercicio> = {}): DatosDeEjercicio => ({
  nombre,
  equipamiento: "maquina",
  musculoPrimario: "cuadriceps",
  musculosSecundarios: ["gluteos"],
  tipo: "peso_reps",
  instrucciones: "",
  erroresComunes: "",
  ...extra,
});

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "OK";
  } catch (e) {
    return e instanceof ErrorDeAccion ? e.message : String(e);
  }
}

const creadas: string[] = [];

describe.skipIf(!CLAVE_SERVICIO)("Requirement: Ejercicios del gimnasio en el panel (contra la base local)", () => {
  afterAll(async () => {
    const a = admin();
    // Como el Jefe: el service role no ejecuta las funciones de los checks de `ejercicio` (privado).
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const limpieza = await jefe.from("ejercicio").update({ borrado_en: new Date().toISOString() }).like("nombre", `${PREFIJO}%`).is("borrado_en", null);
    if (limpieza.error) throw limpieza.error;
    if (creadas.length) {
      await a.from("maquina_ejercicio").delete().in("maquina_id", creadas);
      await a.from("maquina").update({ borrado_en: new Date().toISOString() }).in("id", creadas);
      for (const id of creadas) {
        const { data } = await a.storage.from("maquinas").list(`${NORTE}/${id}`);
        if (data?.length) await a.storage.from("maquinas").remove(data.map((f) => `${NORTE}/${id}/${f.name}`));
      }
    }
  });

  it("La admin de sede crea, edita, filtra y borra un ejercicio del gimnasio", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const id = await guardarEjercicio(ana, NORTE, null, ejercicio(`${PREFIJO} Prensa 45°`, { instrucciones: "  Empujá con los talones.  " }));
    const f = filtrosDeBiblioteca({ q: PREFIJO, musculo: "gluteos" }, true);
    const lista = await listarEjercicios(ana, NORTE, f);
    expect(lista.filas.map((e) => e.id)).toEqual([id]);
    expect(lista.filas[0]?.instrucciones).toBe("Empujá con los talones.");

    await guardarEjercicio(ana, NORTE, id, ejercicio(`${PREFIJO} Prensa 45° editada`, { musculosSecundarios: [] }));
    const editada = await listarEjercicios(ana, NORTE, filtrosDeBiblioteca({ q: PREFIJO, musculo: "gluteos" }, true));
    expect(editada.total).toBe(0);

    await borrarEjercicio(ana, NORTE, id);
    expect((await listarEjercicios(ana, NORTE, filtrosDeBiblioteca({ q: PREFIJO }, true))).total).toBe(0);
    expect(await codigoDe(borrarEjercicio(ana, NORTE, id))).toBe("EJERCICIO_INEXISTENTE");
  });

  it("Nombre repetido (sin acentos ni mayúsculas) y secundario igual al primario", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    await guardarEjercicio(jefe, NORTE, null, ejercicio(`${PREFIJO} Remo en máquina`));
    expect(await codigoDe(guardarEjercicio(jefe, NORTE, null, ejercicio(`${PREFIJO.toLowerCase()} remo en maquina`)))).toBe(
      "EJERCICIO_DUPLICADO",
    );
    expect(await codigoDe(guardarEjercicio(jefe, NORTE, null, ejercicio(`${PREFIJO} Otro`, { musculosSecundarios: ["cuadriceps"] })))).toBe(
      "SECUNDARIO_REPETIDO",
    );
    expect(await codigoDe(guardarEjercicio(jefe, NORTE, null, ejercicio(`${PREFIJO} Otro`, { tipo: "inventado" })))).toBe("TIPO_INVALIDO");
  });

  it("El entrenador y el Jefe de otra cadena no escriben ejercicios del gimnasio", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    expect(await codigoDe(guardarEjercicio(elena, NORTE, null, ejercicio(`${PREFIJO} Del entrenador`)))).toBe("SIN_PERMISO");
    const jimena = await ingresar("jefe.sur@ejemplo.test");
    expect(await codigoDe(guardarEjercicio(jimena, NORTE, null, ejercicio(`${PREFIJO} De Sur`)))).toBe("SIN_PERMISO");
  });

  it("El Jefe crea una máquina con dos ejercicios y foto; al editarla quedan los pedidos y la foto nueva", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const id = await guardarMaquina(
      jefe,
      NORTE,
      null,
      { nombre: `${PREFIJO} Prensa`, sedeId: CENTRO, ubicacion: "Planta alta", ejercicios: [PRESS_BANCA, SENTADILLA] },
      { archivo: png(), quitar: false },
    );
    creadas.push(id);
    const [m1] = await listarMaquinas(jefe, NORTE, "todas", { maquinaId: id });
    expect(m1?.codigo).toMatch(/^[A-Z2-9]{12}$/);
    expect(m1?.ejercicios.map((e) => e.id).sort()).toEqual([PRESS_BANCA, SENTADILLA].sort());
    expect(m1?.fotoPath).toMatch(new RegExp(`^${NORTE}/${id}/\\d+\\.png$`));
    const primera = m1?.fotoPath ?? "";

    await guardarMaquina(jefe, NORTE, id, { nombre: `${PREFIJO} Prensa 45°`, sedeId: CENTRO, ubicacion: "", ejercicios: [SENTADILLA] }, {
      archivo: png(),
      quitar: false,
    });
    const [m2] = await listarMaquinas(jefe, NORTE, "todas", { maquinaId: id });
    expect(m2?.ejercicios.map((e) => e.id)).toEqual([SENTADILLA]);
    expect(m2?.ubicacion).toBeNull();
    expect(m2?.codigo).toBe(m1?.codigo);
    expect(m2?.fotoPath).not.toBe(primera);
    const { data } = await admin().storage.from("maquinas").list(`${NORTE}/${id}`);
    expect(data?.map((f) => `${NORTE}/${id}/${f.name}`)).toEqual([m2?.fotoPath]);

    expect(await codigoDe(guardarMaquina(jefe, NORTE, id, { nombre: "X", sedeId: SEDE_NORTE, ubicacion: "", ejercicios: [] }, SIN_FOTO))).toBe(
      "SEDE_INVALIDA",
    );
    const svg = new Blob(["<svg/>"], { type: "image/svg+xml" });
    expect(await codigoDe(guardarMaquina(jefe, NORTE, id, { nombre: "X", sedeId: CENTRO, ubicacion: "", ejercicios: [] }, { archivo: svg, quitar: false }))).toBe(
      "FOTO_INVALIDA",
    );

    await borrarMaquina(jefe, NORTE, id);
    expect(await listarMaquinas(jefe, NORTE, "todas", { maquinaId: id })).toEqual([]);
  });

  it("La admin de una sede no crea máquinas en otra sede", async () => {
    const alicia = await ingresar("admin.norte@ejemplo.test");
    const datos = { nombre: `${PREFIJO} Ajena`, sedeId: CENTRO, ubicacion: "", ejercicios: [] };
    expect(await codigoDe(guardarMaquina(alicia, NORTE, null, datos, SIN_FOTO))).toBe("SIN_PERMISO");
  });

  it("Con el módulo apagado no se crean máquinas (Sur)", async () => {
    const jimena = await ingresar("jefe.sur@ejemplo.test");
    const datos = { nombre: `${PREFIJO} Sur`, sedeId: "c0000000-0000-4000-8000-000000000003", ubicacion: "", ejercicios: [] };
    expect(await codigoDe(guardarMaquina(jimena, SUR, null, datos, SIN_FOTO))).toBe("SIN_PERMISO");
    expect(await listarMaquinas(jimena, SUR, "todas")).toEqual([]);
  });

  it("Las sugerencias traen generales y del gimnasio, sin acentos", async () => {
    const jefe = await ingresar("jefe.norte@ejemplo.test");
    const s = await sugerirEjercicios(jefe, NORTE, "press de banca");
    expect(s.some((e) => e.id === PRESS_BANCA && e.ambito === "global")).toBe(true);
    expect(await sugerirEjercicios(jefe, NORTE, "p")).toEqual([]);
  });
});
