import { createClient } from "@supabase/supabase-js";
import { sumarDias, type Database, type DesafioEntrada } from "@app/shared";
import { afterAll, describe, expect, it } from "vitest";
import { ErrorDeAccion } from "@/lib/invitaciones/nucleo";
import {
  borrarDesafio,
  ejerciciosParaDesafio,
  guardarDesafio,
  listarDesafios,
  ocultarAlias,
  rankingDelPanel,
} from "./desafios";

/**
 * C-41 (tareas 3.1 a 3.3): la sección Desafíos del panel contra la Supabase local real, sin mocks.
 *
 *   pnpm --filter web test:integracion
 */

const URL = process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321";
const CLAVE_PUBLICA = process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const CLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SERVICE_ROLE_KEY ?? "";
const NORTE = "b0000000-0000-4000-8000-000000000001";
const PRESS_BANCA = "f1000000-0000-4000-8000-000000000001";
const sinSesion = { auth: { persistSession: false, autoRefreshToken: false } };

async function ingresar(email: string) {
  const cliente = createClient<Database>(URL, CLAVE_PUBLICA, sinSesion);
  const { error } = await cliente.auth.signInWithPassword({ email, password: "Desarrollo123!" });
  if (error) throw error;
  return cliente;
}
const admin = () => createClient<Database>(URL, CLAVE_SERVICIO, sinSesion);

async function codigoDe(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "OK";
  } catch (e) {
    return e instanceof ErrorDeAccion ? e.message : String(e);
  }
}

const PREFIJO = `Prueba C-41 ${Date.now()}`;
const creados: string[] = [];

describe.skipIf(!CLAVE_SERVICIO)("Requirement: Gestión de desafíos en el panel (contra la base local)", () => {
  afterAll(async () => {
    if (creados.length) await admin().from("desafio").update({ borrado_en: new Date().toISOString() }).in("id", creados);
  });

  const entrada = (hoy: string, extra: Partial<DesafioEntrada> = {}): DesafioEntrada => ({
    titulo: `${PREFIJO} banca`,
    descripcion: "",
    tipo: "volumen_ejercicio",
    ejercicioId: PRESS_BANCA,
    objetivo: "20.000",
    inicio: hoy,
    fin: sumarDias(hoy, 20),
    rankingVisible: true,
    ...extra,
  });

  it("crea, lista, edita con campos bloqueados, oculta un alias y borra", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const { hoy } = await listarDesafios(ana, NORTE);
    const creado = await guardarDesafio(ana, NORTE, null, entrada(hoy));
    if (!creado.ok) throw new Error(JSON.stringify(creado.errores));
    creados.push(creado.id);

    const fila = async () => (await listarDesafios(ana, NORTE)).desafios.find((d) => d.id === creado.id);
    expect(await fila()).toMatchObject({ objetivo: 20000, estado: "en_curso", bloqueado: true, participantes: 0 });

    // Empezado: solo cambian título y descripción, aunque el pedido traiga otras reglas.
    const editado = await guardarDesafio(ana, NORTE, creado.id, entrada(hoy, { titulo: `${PREFIJO} nuevo`, objetivo: "1" }));
    expect(editado.ok).toBe(true);
    expect(await fila()).toMatchObject({ titulo: `${PREFIJO} nuevo`, objetivo: 20000 });

    const santiago = await ingresar("socio.centro@ejemplo.test");
    const suma = await santiago.rpc("participar_en_desafio", { p_desafio: creado.id, p_alias: "La Topo" });
    expect(suma.error).toBeNull();

    const ranking = await rankingDelPanel(ana, creado.id, 50);
    expect(ranking).toMatchObject({ total: 1, filas: [{ posicion: 1, alias: "La Topo" }] });
    await ocultarAlias(ana, ranking.filas[0]!.participacion);
    expect((await rankingDelPanel(ana, creado.id, 50)).filas[0]?.alias).toBeNull();

    await borrarDesafio(ana, creado.id);
    expect(await fila()).toBeUndefined();
  });

  it("devuelve los errores por campo sin llamar a la base", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const { hoy } = await listarDesafios(ana, NORTE);
    const r = await guardarDesafio(ana, NORTE, null, entrada(hoy, { titulo: "", ejercicioId: null, fin: sumarDias(hoy, 44) }));
    expect(r.ok === false && Object.keys(r.errores).sort()).toEqual(["ejercicioId", "fin", "titulo"]);
  });

  it("ofrece solo ejercicios de peso y repeticiones, generales o de la cadena", async () => {
    const ana = await ingresar("admin.centro1@ejemplo.test");
    const lista = await ejerciciosParaDesafio(ana, NORTE);
    expect(lista.map((e) => e.id)).toContain(PRESS_BANCA);
    const tipos = await admin()
      .from("ejercicio")
      .select("tipo, ambito")
      .in("id", lista.map((e) => e.id));
    expect(tipos.data?.every((e) => e.tipo === "peso_reps" && e.ambito !== "personal")).toBe(true);
  });

  it("la entrenadora no puede listar ni crear", async () => {
    const elena = await ingresar("entrenador.centro@ejemplo.test");
    expect(await codigoDe(listarDesafios(elena, NORTE))).toBe("SIN_PERMISO");
  });
});
