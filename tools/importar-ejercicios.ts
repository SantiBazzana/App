// pnpm tools:importar-ejercicios — biblioteca global de ejercicios y plantillas generales (C-10, design D1 a D4).
//
//   revisar
//       Lee data/ejercicios/ y muestra los problemas de la biblioteca, sin tocar ninguna base.
//
//   cargar
//       Revisa y carga los ejercicios (importar_ejercicios) y después las plantillas (importar_plantillas),
//       las dos solo para la service role. Base: SUPABASE_URL (o NEXT_PUBLIC_SUPABASE_URL; por defecto la
//       local) y SUPABASE_SERVICE_ROLE_KEY. Volver a cargar no duplica nada (D3).
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { revisarBiblioteca, type Database, type EjercicioGlobal, type PlantillaGeneral, type ProblemaBiblioteca } from "@app/shared";

const RAIZ = new URL("../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const URL_LOCAL = "http://127.0.0.1:54321";
export const TAMANO_LOTE = 500;

export const RUTAS = {
  ejercicios: join("data", "ejercicios", "ejercicios.json"),
  plantillas: join("data", "ejercicios", "plantillas.json"),
} as const;

export interface Biblioteca {
  ejercicios: EjercicioGlobal[];
  plantillas: PlantillaGeneral[];
  problemas: ProblemaBiblioteca[];
}

/** Lee los archivos versionados y los revisa (D2). Si hay problemas, no se carga nada. */
export async function armarBiblioteca(raiz: string = RAIZ): Promise<Biblioteca> {
  const ejercicios: unknown = JSON.parse(await readFile(join(raiz, RUTAS.ejercicios), "utf8"));
  const plantillas: unknown = JSON.parse(await readFile(join(raiz, RUTAS.plantillas), "utf8"));
  if (!Array.isArray(ejercicios) || !Array.isArray(plantillas)) {
    throw new Error("ejercicios.json y plantillas.json tienen que ser arreglos");
  }
  const problemas = revisarBiblioteca(ejercicios, plantillas);
  // Con la revisión vacía, los dos arreglos cumplen los esquemas.
  return { ejercicios: ejercicios as EjercicioGlobal[], plantillas: plantillas as PlantillaGeneral[], problemas };
}

export interface ResumenCarga {
  ejercicios: { insertados: number; actualizados: number; sinCambios: number; omitidos: string[]; tipoDistinto: string[] };
  plantillas: { insertadas: number; actualizadas: number; sinCambios: number; omitidas: string[] };
}

/** Variables que usa: SUPABASE_URL o NEXT_PUBLIC_SUPABASE_URL, y SUPABASE_SERVICE_ROLE_KEY. */
export type Entorno = Readonly<Record<string, string | undefined>>;

type Args<F extends keyof Database["public"]["Functions"]> = Database["public"]["Functions"][F]["Args"];

/** D3: ejercicios en lotes y después plantillas, con la service role (solo en esta herramienta, regla dura 2). */
export async function cargar(
  biblioteca: Pick<Biblioteca, "ejercicios" | "plantillas">,
  entorno: Entorno,
): Promise<ResumenCarga> {
  const clave = entorno.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (en local: `npx supabase status -o env`)");
  const url = entorno.SUPABASE_URL ?? entorno.NEXT_PUBLIC_SUPABASE_URL ?? URL_LOCAL;
  const supabase = createClient<Database>(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });

  const total: ResumenCarga = {
    ejercicios: { insertados: 0, actualizados: 0, sinCambios: 0, omitidos: [], tipoDistinto: [] },
    plantillas: { insertadas: 0, actualizadas: 0, sinCambios: 0, omitidas: [] },
  };
  for (let i = 0; i < biblioteca.ejercicios.length; i += TAMANO_LOTE) {
    const lote = biblioteca.ejercicios.slice(i, i + TAMANO_LOTE);
    const { data, error } = await supabase.rpc("importar_ejercicios", {
      p_ejercicios: lote as unknown as Args<"importar_ejercicios">["p_ejercicios"],
    });
    if (error) throw new Error(`Ejercicios, lote ${i / TAMANO_LOTE + 1}: ${error.message}`);
    const r = data as unknown as ResumenCarga["ejercicios"];
    total.ejercicios.insertados += r.insertados;
    total.ejercicios.actualizados += r.actualizados;
    total.ejercicios.sinCambios += r.sinCambios;
    total.ejercicios.omitidos.push(...r.omitidos);
    total.ejercicios.tipoDistinto.push(...r.tipoDistinto);
  }
  if (biblioteca.plantillas.length > 0) {
    const { data, error } = await supabase.rpc("importar_plantillas", {
      p_plantillas: biblioteca.plantillas as unknown as Args<"importar_plantillas">["p_plantillas"],
    });
    if (error) throw new Error(`Plantillas: ${error.message}`);
    total.plantillas = data as unknown as ResumenCarga["plantillas"];
  }
  return total;
}

function describir(p: ProblemaBiblioteca): string {
  return [p.codigo, p.clave, p.detalle].filter(Boolean).join(" · ");
}

if (import.meta.main) {
  const [comando] = process.argv.slice(2);
  try {
    if (comando === "revisar" || comando === "cargar") {
      const biblioteca = await armarBiblioteca();
      if (biblioteca.problemas.length > 0) {
        console.error(`La biblioteca tiene ${biblioteca.problemas.length} problemas:\n  ${biblioteca.problemas.map(describir).join("\n  ")}`);
        process.exitCode = 1;
      } else if (comando === "revisar") {
        console.log(`Biblioteca correcta: ${biblioteca.ejercicios.length} ejercicios y ${biblioteca.plantillas.length} plantillas`);
      } else {
        const { ejercicios: e, plantillas: p } = await cargar(biblioteca, process.env);
        console.log(`Ejercicios: ${e.insertados} nuevos, ${e.actualizados} actualizados, ${e.sinCambios} sin cambios`);
        for (const clave of e.omitidos) console.log(`  Dado de baja por el superadmin (no se toca): ${clave}`);
        for (const clave of e.tipoDistinto) console.log(`  El tipo cambió en el archivo y no se actualiza (decidir a mano): ${clave}`);
        console.log(`Plantillas: ${p.insertadas} nuevas, ${p.actualizadas} actualizadas, ${p.sinCambios} sin cambios`);
        for (const clave of p.omitidas) console.log(`  Plantilla dada de baja por el superadmin (no se toca): ${clave}`);
      }
    } else {
      console.error("Uso: pnpm tools:importar-ejercicios <revisar | cargar>");
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
