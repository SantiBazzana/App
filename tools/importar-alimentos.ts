// pnpm tools:importar-alimentos — catálogo global de alimentos (C-21, design D1 a D7).
//
//   preparar-usda --dir <carpeta> [--dir <carpeta>]
//       Lee la descarga oficial de USDA FoodData Central (CSV de Foundation Foods y SR Legacy, no
//       versionados) y escribe data/alimentos/usda/valores.json con los valores por 100 g de cada
//       fdc_id de la lista elegida y de los ingredientes de los platos típicos.
//
//   revisar
//       Arma el catálogo desde los archivos versionados y muestra los errores, sin tocar ninguna base.
//
//   cargar
//       Arma, valida y carga el catálogo con la función importar_alimentos (solo service role).
//       Base: SUPABASE_URL (o NEXT_PUBLIC_SUPABASE_URL; por defecto la local) y SUPABASE_SERVICE_ROLE_KEY.
//       Volver a cargar no duplica nada (D4).
import { createReadStream } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";
import {
  alimentoDePlato,
  alimentoImportadoSchema,
  alimentosDeUsda,
  camposDeNutrientes,
  fueraDeMargen,
  indicesDeColumnas,
  leerListaUsda,
  normalizarTexto,
  partirLineaCsv,
  valoresDeUsda,
  type AlimentoImportado,
  type Database,
  type Plato,
  type ValoresUsda,
} from "@app/shared";

const RAIZ = new URL("../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const URL_LOCAL = "http://127.0.0.1:54321";
export const TAMANO_LOTE = 500;

export const RUTAS = {
  lista: join("data", "alimentos", "usda", "catalogo.csv"),
  valores: join("data", "alimentos", "usda", "valores.json"),
  platos: join("data", "alimentos", "platos", "platos.json"),
  excepciones: join("data", "alimentos", "excepciones-margen.json"),
} as const;

export interface ValorUsdaGuardado extends ValoresUsda {
  fdcId: string;
  /** Descripción original de USDA, para revisar que el nombre en español corresponda. */
  descripcionUsda: string;
}

export interface ArchivoValores {
  fuente: string;
  generado: string;
  alimentos: ValorUsdaGuardado[];
}

export interface Catalogo {
  alimentos: AlimentoImportado[];
  errores: string[];
}

const leerJson = async <T>(raiz: string, ruta: string): Promise<T> => JSON.parse(await readFile(join(raiz, ruta), "utf8")) as T;

/** Arma el catálogo desde los archivos versionados y junta todos los errores (D6). */
export async function armarCatalogo(raiz: string = RAIZ): Promise<Catalogo> {
  const errores: string[] = [];
  const lista = leerListaUsda(await readFile(join(raiz, RUTAS.lista), "utf8"));
  if (!lista.ok) {
    return { alimentos: [], errores: lista.errores.map((e) => `${RUTAS.lista}, línea ${e.linea}: ${e.motivo}`) };
  }
  const archivo = await leerJson<ArchivoValores>(raiz, RUTAS.valores);
  const valores = new Map(archivo.alimentos.map((v) => [v.fdcId, v]));
  const platos = await leerJson<Plato[]>(raiz, RUTAS.platos);
  const excepciones = await leerJson<Record<string, string>>(raiz, RUTAS.excepciones);

  const usda = alimentosDeUsda(lista.valor, valores);
  for (const fdcId of usda.sinValores) errores.push(`USDA ${fdcId}: no tiene valores en ${RUTAS.valores} (correr preparar-usda)`);

  const enLista = new Set(lista.valor.map((e) => e.fdcId));
  const deLista = new Map([...valores].filter(([id]) => enLista.has(id)));
  const alimentos: AlimentoImportado[] = [...usda.alimentos];
  const claves = new Set<string>();
  for (const plato of platos) {
    if (claves.has(plato.clave)) errores.push(`Plato ${plato.clave}: clave repetida`);
    claves.add(plato.clave);
    if (!plato.receta?.url?.startsWith("https://") || !/^\d{4}-\d{2}-\d{2}$/.test(plato.receta?.consultada ?? "")) {
      errores.push(`Plato ${plato.clave}: falta el enlace https a la receta o la fecha de consulta`);
    }
    const r = alimentoDePlato(plato, deLista);
    if (r.ok) alimentos.push(r.valor);
    else errores.push(`Plato ${plato.clave}: ${r.codigo} (el ingrediente tiene que estar en la lista USDA)`);
  }

  const nombres = new Map<string, string>();
  for (const a of alimentos) {
    const id = `${a.fuente}:${a.fuenteRef}`;
    const validacion = alimentoImportadoSchema.safeParse(a);
    if (!validacion.success) errores.push(`${id} (${a.nombre}): ${validacion.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    const nombre = normalizarTexto(a.nombre);
    const previo = nombres.get(nombre);
    if (previo) errores.push(`${id}: el nombre "${a.nombre}" ya lo usa ${previo}`);
    nombres.set(nombre, id);
  }
  for (const f of fueraDeMargen(alimentos, excepciones)) {
    errores.push(`${f.fuente}:${f.fuenteRef} (${f.nombre}): kcal fuera del margen del 15 % (${f.diferenciaPorcentaje} %); corregir o sumar a ${RUTAS.excepciones} con el motivo`);
  }
  for (const clave of Object.keys(excepciones)) {
    if (!alimentos.some((a) => `${a.fuente}:${a.fuenteRef}` === clave)) errores.push(`${RUTAS.excepciones}: ${clave} no está en el catálogo`);
  }
  return { alimentos, errores };
}

/** Recorre un CSV grande línea por línea (food_nutrient.csv pesa decenas de MB). */
async function* lineasDe(ruta: string): AsyncGenerator<string> {
  const lector = createInterface({ input: createReadStream(ruta, "utf8"), crlfDelay: Infinity });
  for await (const linea of lector) yield linea;
}

/** fdc_id que hacen falta: la lista elegida y los ingredientes de los platos. */
async function fdcIdsNecesarios(raiz: string): Promise<Set<string>> {
  const lista = leerListaUsda(await readFile(join(raiz, RUTAS.lista), "utf8"));
  if (!lista.ok) throw new Error(`La lista elegida tiene errores; correr "revisar"`);
  const platos = await leerJson<Plato[]>(raiz, RUTAS.platos);
  return new Set([...lista.valor.map((e) => e.fdcId), ...platos.flatMap((p) => p.ingredientes.map((i) => i.fdcId))]);
}

/** D1: lee las descargas de USDA y escribe valores.json (ordenado, para que el diff se pueda revisar). */
export async function prepararUsda(carpetas: readonly string[], raiz: string = RAIZ): Promise<{ escritos: number; faltan: string[] }> {
  const necesarios = await fdcIdsNecesarios(raiz);
  const descripciones = new Map<string, string>();
  const filas: { fdcId: string; nutrienteId: string; cantidad: number }[] = [];
  let mapaCampos: ReturnType<typeof camposDeNutrientes> = new Map();

  for (const carpeta of carpetas) {
    mapaCampos = new Map([...mapaCampos, ...camposDeNutrientes(await readFile(join(carpeta, "nutrient.csv"), "utf8"))]);

    let indiceFood: Record<"fdc_id" | "description", number> | null = null;
    for await (const linea of lineasDe(join(carpeta, "food.csv"))) {
      if (!indiceFood) {
        indiceFood = indicesDeColumnas(linea, ",", ["fdc_id", "description"] as const);
        continue;
      }
      const c = partirLineaCsv(linea, ",");
      const id = (c[indiceFood.fdc_id] ?? "").trim();
      if (necesarios.has(id)) descripciones.set(id, (c[indiceFood.description] ?? "").trim());
    }

    let indice: Record<"fdc_id" | "nutrient_id" | "amount", number> | null = null;
    for await (const linea of lineasDe(join(carpeta, "food_nutrient.csv"))) {
      if (!indice) {
        indice = indicesDeColumnas(linea, ",", ["fdc_id", "nutrient_id", "amount"] as const);
        continue;
      }
      const c = partirLineaCsv(linea, ",");
      const fdcId = (c[indice.fdc_id] ?? "").trim();
      if (!necesarios.has(fdcId)) continue;
      filas.push({ fdcId, nutrienteId: (c[indice.nutrient_id] ?? "").trim(), cantidad: Number(c[indice.amount]) });
    }
  }

  const valores = valoresDeUsda(filas, mapaCampos);
  const alimentos: ValorUsdaGuardado[] = [...valores]
    .map(([fdcId, v]) => ({ fdcId, descripcionUsda: descripciones.get(fdcId) ?? "", ...v }))
    .sort((a, b) => Number(a.fdcId) - Number(b.fdcId));
  const archivo: ArchivoValores = {
    fuente: "USDA FoodData Central (Foundation Foods y SR Legacy), descarga CSV oficial de fdc.nal.usda.gov",
    generado: new Date().toISOString().slice(0, 10),
    alimentos,
  };
  await writeFile(join(raiz, RUTAS.valores), `${JSON.stringify(archivo, null, 2)}\n`, "utf8");
  return { escritos: alimentos.length, faltan: [...necesarios].filter((id) => !valores.has(id)).sort() };
}

export interface ResumenCarga {
  insertados: number;
  actualizados: number;
  sinCambios: number;
  porcionesNuevas: number;
  porcionesActualizadas: number;
  porcionesAusentes: { fuenteRef: string; porcion: string }[];
}

/** Variables que usa: SUPABASE_URL o NEXT_PUBLIC_SUPABASE_URL, y SUPABASE_SERVICE_ROLE_KEY. */
export type Entorno = Readonly<Record<string, string | undefined>>;

/** D4: carga en lotes con la service role (solo en esta herramienta de servidor, regla dura 2). */
export async function cargar(alimentos: readonly AlimentoImportado[], entorno: Entorno): Promise<ResumenCarga> {
  const clave = entorno.SUPABASE_SERVICE_ROLE_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY (en local: `npx supabase status -o env`)");
  const url = entorno.SUPABASE_URL ?? entorno.NEXT_PUBLIC_SUPABASE_URL ?? URL_LOCAL;
  const supabase = createClient<Database>(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });

  const total: ResumenCarga = { insertados: 0, actualizados: 0, sinCambios: 0, porcionesNuevas: 0, porcionesActualizadas: 0, porcionesAusentes: [] };
  for (let i = 0; i < alimentos.length; i += TAMANO_LOTE) {
    const lote = alimentos.slice(i, i + TAMANO_LOTE);
    const { data, error } = await supabase.rpc("importar_alimentos", { p_alimentos: lote as unknown as Database["public"]["Functions"]["importar_alimentos"]["Args"]["p_alimentos"] });
    if (error) throw new Error(`Lote ${i / TAMANO_LOTE + 1}: ${error.message}`);
    const r = data as unknown as ResumenCarga;
    total.insertados += r.insertados;
    total.actualizados += r.actualizados;
    total.sinCambios += r.sinCambios;
    total.porcionesNuevas += r.porcionesNuevas;
    total.porcionesActualizadas += r.porcionesActualizadas;
    total.porcionesAusentes.push(...r.porcionesAusentes);
  }
  return total;
}

if (import.meta.main) {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { dir: { type: "string", multiple: true } }, strict: true });
  const [comando] = positionals;
  try {
    if (comando === "preparar-usda") {
      if (!values.dir?.length) throw new Error("Indicá las carpetas de la descarga con --dir");
      const r = await prepararUsda(values.dir);
      console.log(`valores.json: ${r.escritos} alimentos`);
      if (r.faltan.length > 0) console.log(`Sin valores en la descarga (revisar el fdc_id): ${r.faltan.join(", ")}`);
    } else if (comando === "revisar" || comando === "cargar") {
      const catalogo = await armarCatalogo();
      if (catalogo.errores.length > 0) {
        console.error(`El catálogo tiene ${catalogo.errores.length} errores:\n  ${catalogo.errores.join("\n  ")}`);
        process.exitCode = 1;
      } else if (comando === "revisar") {
        console.log(`Catálogo correcto: ${catalogo.alimentos.length} alimentos`);
      } else {
        const r = await cargar(catalogo.alimentos, process.env);
        console.log(`Alimentos: ${r.insertados} nuevos, ${r.actualizados} actualizados, ${r.sinCambios} sin cambios`);
        console.log(`Porciones: ${r.porcionesNuevas} nuevas, ${r.porcionesActualizadas} actualizadas`);
        for (const a of r.porcionesAusentes) console.log(`  Porción que ya no está en la fuente (se conserva): ${a.fuenteRef} ${a.porcion}`);
      }
    } else {
      console.error("Uso: pnpm tools:importar-alimentos <preparar-usda --dir <carpeta>… | revisar | cargar>");
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
