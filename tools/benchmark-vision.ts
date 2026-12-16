// pnpm tools:benchmark-vision — benchmark de modelos de visión para PA-05 (C-28, design D11).
//
//   nutrition5k [--cantidad 40]
//       Baja de Nutrition5k (Google Research, CC BY 4.0) la planilla de metadatos y solo las fotos
//       cenitales de los platos elegidos, las comprime como la app y completa sus filas de
//       docs/benchmark-vision/manifiesto.csv. Las fotos van a BENCHMARK_FOTOS_DIR (fuera del repo).
//
//   correr --modelos anthropic/claude-haiku-5-5,google/gemini-3.6-flash,...
//       Corre cada foto del manifiesto en cada modelo con el prompt y los adaptadores reales y escribe
//       docs/benchmark-vision/informe-AAAA-MM-DD.md (y las mediciones crudas en JSON).
//       Claves: ANTHROPIC_API_KEY, GEMINI_API_KEY, OPENAI_API_KEY (solo en tu entorno; nunca al repo).
//       Cuesta plata: 50 fotos × 4 modelos son unos 200 pedidos (centavos a pocos dólares en total).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import sharp from "sharp";
import {
  CALIDAD_JPEG_FOTO_IA,
  CITA_NUTRITION5K,
  COLUMNAS_MANIFIESTO,
  LADO_MAXIMO_FOTO_IA_PX,
  PROVEEDORES_VISION,
  candidatosNutrition5k,
  filaManifiestoCsv,
  informeMarkdown,
  leerManifiesto,
  leerPlatoNutrition5k,
  medirFoto,
  metricasModelo,
  precioVision,
  type FilaManifiesto,
  type Medicion,
  type PlatoNutrition5k,
  type ProveedorVisionNombre,
} from "@app/shared";
import { crearProveedor } from "../supabase/functions/_compartido/vision/proveedores.ts";

const RAIZ = new URL("../", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const DOCS = join(RAIZ, "docs", "benchmark-vision");
const MANIFIESTO = join(DOCS, "manifiesto.csv");
const N5K = "https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset";
const CLAVES: Record<Exclude<ProveedorVisionNombre, "simulado">, string> = {
  anthropic: "ANTHROPIC_API_KEY",
  google: "GEMINI_API_KEY",
  openai: "OPENAI_API_KEY",
};

function carpetaFotos(): string {
  const dir = process.env.BENCHMARK_FOTOS_DIR;
  if (!dir) throw new Error("Falta BENCHMARK_FOTOS_DIR: la carpeta (fuera del repo) donde van las fotos.");
  return dir;
}

/** Igual que la app: lado mayor ≤ 1024 px, JPEG con calidad 0,7, orientación EXIF aplicada. */
async function comprimirComoLaApp(entrada: Buffer | Uint8Array): Promise<Uint8Array> {
  const salida = await sharp(entrada)
    .rotate()
    .resize({ width: LADO_MAXIMO_FOTO_IA_PX, height: LADO_MAXIMO_FOTO_IA_PX, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: Math.round(CALIDAD_JPEG_FOTO_IA * 100) })
    .toBuffer();
  return new Uint8Array(salida);
}

async function leerManifiestoOFallar(): Promise<FilaManifiesto[]> {
  const { filas, errores } = leerManifiesto(await readFile(MANIFIESTO, "utf8"));
  if (errores.length > 0) {
    throw new Error(errores.map((e) => `manifiesto.csv, línea ${e.linea}: ${e.mensaje}`).join("\n"));
  }
  return filas;
}

async function escribirManifiesto(filas: readonly FilaManifiesto[]): Promise<void> {
  await writeFile(MANIFIESTO, [COLUMNAS_MANIFIESTO.join(","), ...filas.map(filaManifiestoCsv), ""].join("\n"), "utf8");
}

async function nutrition5k(cantidad: number): Promise<void> {
  const dir = join(carpetaFotos(), "nutrition5k");
  await mkdir(dir, { recursive: true });
  const platos: PlatoNutrition5k[] = [];
  for (const cafe of ["cafe1", "cafe2"]) {
    const r = await fetch(`${N5K}/metadata/dish_metadata_${cafe}.csv`);
    if (!r.ok) throw new Error(`No se pudo bajar la planilla de ${cafe}: HTTP ${r.status}`);
    for (const linea of (await r.text()).split(/\r?\n/)) {
      const plato = leerPlatoNutrition5k(linea);
      if (plato) platos.push(plato);
    }
  }

  const elegidos: FilaManifiesto[] = [];
  for (const plato of candidatosNutrition5k(platos, cantidad)) {
    if (elegidos.length >= cantidad) break;
    const r = await fetch(`${N5K}/imagery/realsense_overhead/${plato.dishId}/rgb.png`);
    if (!r.ok) continue; // no todos los platos tienen foto cenital
    const archivo = `nutrition5k/${plato.dishId}.jpg`;
    await writeFile(join(carpetaFotos(), archivo), await comprimirComoLaApp(new Uint8Array(await r.arrayBuffer())));
    elegidos.push({
      archivo, origen: "nutrition5k", plato: plato.dishId, ingredientes: plato.ingredientes,
      kcal: plato.kcal, proteinas: plato.proteinas, carbohidratos: plato.carbohidratos, grasas: plato.grasas, sinComida: false,
    });
    console.log(`${elegidos.length}/${cantidad} ${plato.dishId}`);
  }

  const propias = (await leerManifiestoOFallar()).filter((f) => f.origen !== "nutrition5k");
  await escribirManifiesto([...elegidos, ...propias]);
  console.log(`Listo: ${elegidos.length} platos de Nutrition5k en el manifiesto. ${CITA_NUTRITION5K}`);
}

async function correr(modelos: string[]): Promise<void> {
  const filas = await leerManifiestoOFallar();
  const listas = filas.filter((f) => f.sinComida || f.kcal !== null);
  const sinPesar = filas.length - listas.length;
  if (sinPesar > 0) console.warn(`${sinPesar} platos del manifiesto todavía no tienen kcal de referencia: quedan afuera.`);

  // Primero los modelos y sus claves: un error acá no tiene que esperar a comprimir las fotos.
  const clientes = modelos.map((nombre) => {
    const [proveedor = "", ...resto] = nombre.split("/");
    const modelo = resto.join("/");
    if (!(PROVEEDORES_VISION as readonly string[]).includes(proveedor) || proveedor === "simulado" || !precioVision(proveedor, modelo)) {
      throw new Error(`Modelo sin adaptador o sin precio en PRECIOS_VISION: ${nombre}`);
    }
    const variable = CLAVES[proveedor as keyof typeof CLAVES];
    const clave = process.env[variable];
    if (!clave) throw new Error(`Falta ${variable} para ${nombre}.`);
    return { nombre, cliente: crearProveedor({ proveedor: proveedor as ProveedorVisionNombre, modelo, clave }) };
  });

  const fotos = new Map<string, Uint8Array>();
  for (const fila of listas) {
    const ruta = join(carpetaFotos(), fila.archivo);
    const original = await readFile(ruta).catch(() => null);
    if (!original) {
      // Las fotos sin comida pueden llegar después: se corre sin ellas y el informe muestra 0/0.
      if (!fila.sinComida) throw new Error(`Falta la foto ${ruta} (fila "${fila.plato}" del manifiesto).`);
      console.warn(`Falta la foto ${ruta}: queda afuera de esta corrida.`);
      continue;
    }
    fotos.set(fila.archivo, await comprimirComoLaApp(original));
  }
  const aMedir = listas.filter((f) => fotos.has(f.archivo));

  const mediciones: Medicion[] = [];
  const metricas = [];
  for (const { nombre, cliente } of clientes) {
    const delModelo: Medicion[] = [];
    for (const fila of aMedir) {
      const m = await medirFoto(cliente, fotos.get(fila.archivo) ?? new Uint8Array(), () => performance.now(), fila.archivo);
      delModelo.push(m);
      console.log(`${nombre} ${fila.archivo}: ${m.error ?? `${Math.round(m.kcal ?? 0)} kcal`} (${Math.round(m.latenciaMs)} ms)`);
    }
    mediciones.push(...delModelo);
    metricas.push(metricasModelo(nombre, filas, delModelo));
  }

  const fecha = new Date().toISOString().slice(0, 10);
  await writeFile(join(DOCS, `informe-${fecha}.md`), informeMarkdown(fecha, metricas), "utf8");
  await writeFile(join(DOCS, `mediciones-${fecha}.json`), `${JSON.stringify(mediciones, null, 2)}\n`, "utf8");
  console.log(`Informe: docs/benchmark-vision/informe-${fecha}.md`);
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { cantidad: { type: "string", default: "40" }, modelos: { type: "string" } },
});
const [comando] = positionals;
try {
  if (comando === "nutrition5k") {
    await nutrition5k(Number(values.cantidad));
  } else if (comando === "correr" && values.modelos) {
    await correr(values.modelos.split(",").map((m) => m.trim()).filter(Boolean));
  } else {
    console.error("Uso: pnpm tools:benchmark-vision nutrition5k [--cantidad 40]\n     pnpm tools:benchmark-vision correr --modelos proveedor/modelo,...");
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
