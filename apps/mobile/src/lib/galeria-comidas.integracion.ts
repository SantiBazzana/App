import type { Database, MomentoComida } from "@app/shared";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { borrarFotoDeComida, guardarHoraYNota, traerComida, traerComidas, urlsDeFotos } from "./galeria-comidas";
import { supabase } from "@/lib/supabase";

/**
 * C-30: la galería contra la Supabase local real (regla dura 8). Se corre aparte, con la base
 * levantada: `pnpm --filter mobile test:integracion`. Usa la socia ficticia del seed y borra lo que crea.
 */

jest.mock("@/lib/supabase", () => {
  const { createClient } = jest.requireActual<typeof import("@supabase/supabase-js")>("@supabase/supabase-js");
  // Valores fijos de la Supabase local de desarrollo (no son secretos, ver lib/supabase.ts).
  return {
    supabase: createClient(
      process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321",
      process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH",
      { auth: { persistSession: false, autoRefreshToken: false } },
    ),
  };
});
jest.mock("@/offline/red", () => ({ hayRed: async () => true }));

const EMAIL_SEED = "socio.centro@ejemplo.test";
const CONTRASENIA_SEED = "Desarrollo123!";
const CADENA_NORTE = "b0000000-0000-4000-8000-000000000001";
// Días viejos para no mezclarse con lo que haya en el diario de la socia del seed.
const PRIMERO = "2019-03-01";
const SEGUNDO = "2019-03-02";
const TODO = { rango: { desde: PRIMERO, hasta: SEGUNDO }, momento: null };

jest.setTimeout(30_000);

// La plataforma, para prender la IA de la cadena: sin eso la base no deja registrar fotos (C-29).
const plataforma = createClient<Database>(
  process.env.SUPABASE_URL_LOCAL ?? "http://127.0.0.1:54321",
  process.env.SUPABASE_CLAVE_PUBLICA_LOCAL ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH",
  { auth: { persistSession: false, autoRefreshToken: false } },
);

async function cambiarIa(activo: boolean): Promise<void> {
  const { error } = await plataforma.rpc("admin_plataforma_cambiar_ia", { p_gimnasio: CADENA_NORTE, p_activo: activo });
  if (error) throw new Error(error.message);
}

describe("Galería contra la Supabase local", () => {
  let usuarioId = "";
  const otorgados: ("registro_nutricional" | "fotos_ia")[] = [];
  const almuerzo = randomUUID();
  const cena = randomUUID();
  const desayuno = randomUUID();
  const fotoId = randomUUID();
  let ruta = "";
  let iaPrendidaPorElTest = false;

  beforeAll(async () => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: EMAIL_SEED, password: CONTRASENIA_SEED });
    if (error || !data.user) throw error ?? new Error("Sin usuario");
    usuarioId = data.user.id;

    const admin = await plataforma.auth.signInWithPassword({ email: "superadmin@ejemplo.test", password: CONTRASENIA_SEED });
    if (admin.error) throw admin.error;
    const cadena = await supabase.from("gimnasio").select("ia_habilitada").eq("id", CADENA_NORTE).single();
    if (cadena.error) throw new Error(cadena.error.message);
    if (!cadena.data.ia_habilitada) {
      await cambiarIa(true);
      iaPrendidaPorElTest = true;
    }

    for (const tipo of ["registro_nutricional", "fotos_ia"] as const) {
      const vigentes = await supabase.from("consentimiento").select("id").eq("tipo", tipo).eq("gimnasio_id", CADENA_NORTE).is("retirado_en", null);
      if (vigentes.data?.length) continue;
      const otorgado = await supabase.rpc("otorgar_consentimiento", { p_gimnasio: CADENA_NORTE, p_tipo: tipo, p_version: "integracion" });
      if (otorgado.error) throw new Error(otorgado.error.message);
      otorgados.push(tipo);
    }

    const comida = (id: string, fecha_local: string, momento: MomentoComida) => ({ id, usuario_id: usuarioId, gimnasio_id: CADENA_NORTE, fecha_local, momento });
    const alta = await supabase.from("registro_comida").insert([comida(cena, PRIMERO, "cena"), comida(almuerzo, SEGUNDO, "almuerzo"), comida(desayuno, SEGUNDO, "desayuno")]);
    if (alta.error) throw new Error(alta.error.message);
    const items = await supabase
      .from("item_registro_comida")
      .insert([almuerzo, cena, desayuno].map((registro_id) => ({ registro_id, gramos: 150, origen: "manual", nombre: "Alimento de prueba", kcal: 100, proteinas_g: 1, carbohidratos_g: 2, grasas_g: 3 })));
    if (items.error) throw new Error(items.error.message);
    // Como la app (C-29): primero la fila, que fija la ruta; después el archivo y la comida.
    const foto = await supabase.from("foto_comida").insert({ id: fotoId, gimnasio_id: CADENA_NORTE, fecha_local: SEGUNDO, momento: "almuerzo" } as Database["public"]["Tables"]["foto_comida"]["Insert"]).select("storage_path").single();
    if (foto.error) throw new Error(foto.error.message);
    ruta = foto.data.storage_path as string;
    const archivo = await supabase.storage.from("fotos-comida").upload(ruta, new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), { contentType: "image/jpeg" });
    if (archivo.error) throw new Error(archivo.error.message);
    const enlace = await supabase.from("foto_comida").update({ registro_id: almuerzo }).eq("id", fotoId).select("id");
    if (enlace.error || !enlace.data.length) throw new Error(enlace.error?.message ?? "No se pudo vincular la foto");
  });

  afterAll(async () => {
    await supabase.storage.from("fotos-comida").remove([ruta]);
    await supabase.from("foto_comida").delete().eq("id", fotoId);
    await supabase.from("registro_comida").update({ borrado_en: new Date().toISOString() }).in("id", [almuerzo, cena, desayuno]);
    for (const tipo of otorgados) await supabase.rpc("retirar_consentimiento", { p_gimnasio: CADENA_NORTE, p_tipo: tipo });
    if (iaPrendidaPorElTest) await cambiarIa(false);
    await supabase.auth.signOut();
    await plataforma.auth.signOut();
  });

  it("trae las comidas del rango, por fecha descendente y por momento, con ítems y foto", async () => {
    const comidas = await traerComidas(CADENA_NORTE, usuarioId, TODO, 0);
    expect(comidas.map((c) => c.id)).toEqual([desayuno, almuerzo, cena]);
    expect(comidas[1]!.foto).toEqual({ id: fotoId, ruta });
    expect(comidas[1]!.totales.kcal).toBe(100);
  });

  it("filtra por momento y por fechas, y pagina", async () => {
    const cenas = await traerComidas(CADENA_NORTE, usuarioId, { ...TODO, momento: "cena" }, 0);
    expect(cenas.map((c) => c.id)).toEqual([cena]);
    const uno = await traerComidas(CADENA_NORTE, usuarioId, { rango: { desde: PRIMERO, hasta: PRIMERO }, momento: null }, 0);
    expect(uno.map((c) => c.id)).toEqual([cena]);
    expect((await traerComidas(CADENA_NORTE, usuarioId, TODO, 2)).map((c) => c.id)).toEqual([cena]);
  });

  it("guarda la hora y la nota, firma la URL y borra la foto sin borrar la comida", async () => {
    expect(await guardarHoraYNota(almuerzo, { hora: "13:05", nota: "Con ensalada" })).toEqual({ ok: true });
    expect(await traerComida(almuerzo, CADENA_NORTE, usuarioId)).toMatchObject({ hora: "13:05", nota: "Con ensalada", horaEsDeCarga: false });

    const urls = await urlsDeFotos([ruta]);
    expect((await fetch(urls[ruta]!)).status).toBe(200);

    expect(await borrarFotoDeComida(fotoId, ruta)).toEqual({ ok: true });
    const despues = await traerComida(almuerzo, CADENA_NORTE, usuarioId);
    expect(despues).toMatchObject({ foto: null, nota: "Con ensalada" });
    expect(despues!.items).toHaveLength(1);
    expect(await urlsDeFotos([ruta])).toEqual({});
  });

  it("una comida borrada no aparece y no se puede editar", async () => {
    await supabase.from("registro_comida").update({ borrado_en: new Date().toISOString() }).eq("id", desayuno);
    expect(await traerComida(desayuno, CADENA_NORTE, usuarioId)).toBeNull();
    expect((await traerComidas(CADENA_NORTE, usuarioId, TODO, 0)).map((c) => c.id)).toEqual([almuerzo, cena]);
    expect(await guardarHoraYNota(desayuno, { hora: null, nota: "x" })).toMatchObject({ ok: false });
  });
});
