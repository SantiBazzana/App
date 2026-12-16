import { z } from "zod";

/**
 * Lo que el gimnasio se lleva al irse (C-54, D6): un CSV por tema dentro de un ZIP. Solo lo que es
 * de la cadena y los datos de alta de las personas; nada de entrenamientos, comidas ni medidas.
 */

const celda = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const filas = z.array(z.record(z.string(), celda));

export const TEMAS_EXPORTACION = {
  sedes: ["nombre", "direccion", "estado"],
  personal: ["nombre", "email", "rol", "sedes", "alta"],
  socios: ["nombre", "email", "rol", "sedes", "alta"],
  ejercicios: ["nombre", "equipamiento", "musculo_primario", "tipo", "instrucciones"],
  maquinas: ["nombre", "sede", "ubicacion"],
  rutinas: ["rutina", "orden", "ejercicio", "series", "repeticiones", "peso_kg", "descanso_s", "notas"],
  desafios: ["titulo", "descripcion", "tipo", "objetivo", "inicio", "fin"],
  metricas: ["mes", "sede", "altas", "entrenamientos", "socios_que_entrenaron"],
} as const;

export const datosDeCadenaSchema = z.object({
  slug: z.string().min(1),
  sedes: filas,
  personal: filas,
  socios: filas,
  ejercicios: filas,
  maquinas: filas,
  rutinas: filas,
  desafios: filas,
  metricas: filas,
});
export type DatosDeCadena = z.infer<typeof datosDeCadenaSchema>;

export interface ArchivoExportado {
  readonly nombre: string;
  readonly contenido: string;
}

function escapar(valor: unknown): string {
  if (valor === null || valor === undefined) return "";
  let texto = String(valor);
  // Los nombres los escriben las personas: que Excel no los tome como fórmula.
  if (typeof valor === "string" && /^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`;
  return /[;"\r\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
}

/** CSV que abre bien en Excel en español: punto y coma, BOM y CRLF. */
export function aCsv(columnas: readonly string[], datos: readonly Record<string, unknown>[]): string {
  const lineas = [columnas.join(";"), ...datos.map((fila) => columnas.map((c) => escapar(fila[c])).join(";"))];
  return `\uFEFF${lineas.join("\r\n")}\r\n`;
}

export function archivosDeExportacion(datos: DatosDeCadena): ArchivoExportado[] {
  return (Object.keys(TEMAS_EXPORTACION) as (keyof typeof TEMAS_EXPORTACION)[]).map((tema) => ({
    nombre: `${tema}.csv`,
    contenido: aCsv(TEMAS_EXPORTACION[tema], datos[tema]),
  }));
}

const TABLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = (TABLA_CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** ZIP sin compresión (método 0): alcanza para unos CSV y evita una dependencia. */
export function armarZip(archivos: readonly ArchivoExportado[]): Uint8Array<ArrayBuffer> {
  const codificar = new TextEncoder();
  const partes: Uint8Array[] = [];
  const directorio: Uint8Array[] = [];
  let posicion = 0;

  for (const archivo of archivos) {
    const nombre = codificar.encode(archivo.nombre);
    const contenido = codificar.encode(archivo.contenido);
    const crc = crc32(contenido);

    const local = new Uint8Array(30 + nombre.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x0800, true); // nombres en UTF-8
    l.setUint16(12, 0x21, true); // 1 de enero de 1980
    l.setUint32(14, crc, true);
    l.setUint32(18, contenido.length, true);
    l.setUint32(22, contenido.length, true);
    l.setUint16(26, nombre.length, true);
    local.set(nombre, 30);

    const entrada = new Uint8Array(46 + nombre.length);
    const e = new DataView(entrada.buffer);
    e.setUint32(0, 0x02014b50, true);
    e.setUint16(4, 20, true);
    e.setUint16(6, 20, true);
    e.setUint16(8, 0x0800, true);
    e.setUint16(14, 0x21, true);
    e.setUint32(16, crc, true);
    e.setUint32(20, contenido.length, true);
    e.setUint32(24, contenido.length, true);
    e.setUint16(28, nombre.length, true);
    e.setUint32(42, posicion, true);
    entrada.set(nombre, 46);

    partes.push(local, contenido);
    directorio.push(entrada);
    posicion += local.length + contenido.length;
  }

  const tamanoDirectorio = directorio.reduce((s, d) => s + d.length, 0);
  const fin = new Uint8Array(22);
  const f = new DataView(fin.buffer);
  f.setUint32(0, 0x06054b50, true);
  f.setUint16(8, archivos.length, true);
  f.setUint16(10, archivos.length, true);
  f.setUint32(12, tamanoDirectorio, true);
  f.setUint32(16, posicion, true);

  const zip = new Uint8Array(posicion + tamanoDirectorio + fin.length);
  let i = 0;
  for (const parte of [...partes, ...directorio, fin]) {
    zip.set(parte, i);
    i += parte.length;
  }
  return zip;
}
