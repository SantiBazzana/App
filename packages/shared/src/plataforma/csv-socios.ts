import { z } from "zod";
import { exito, fallo, type Resultado } from "../util/resultado";

/** Límites del listado de socios (spec alta-masiva-de-socios, design D9). */
export const MAX_FILAS_CSV = 5000;
export const MAX_BYTES_CSV = 1024 * 1024;

export type MotivoFilaCsv = "NOMBRE_VACIO" | "EMAIL_INVALIDO" | "SEDE_VACIA" | "EMAIL_REPETIDO";
export type ErrorArchivoCsv = "ARCHIVO_VACIO" | "ARCHIVO_DEMASIADO_GRANDE" | "COLUMNAS_FALTANTES" | "DEMASIADAS_FILAS";

export interface FilaSocioCsv {
  /** Número de línea en el archivo (la 1 es el encabezado). */
  linea: number;
  nombre: string;
  email: string;
  sede: string;
}

export interface ErrorFilaCsv extends FilaSocioCsv {
  motivo: MotivoFilaCsv;
  /** Para EMAIL_REPETIDO: la línea donde apareció primero. */
  lineaOriginal?: number;
}

export interface ListadoSocios {
  filas: FilaSocioCsv[];
  errores: ErrorFilaCsv[];
}

const emailValido = z.email();

/** Parte una línea respetando comillas (RFC 4180: "" dentro de comillas es una comilla). */
function partirLinea(linea: string, separador: string): string[] {
  const campos: string[] = [];
  let actual = "";
  let entreComillas = false;
  for (let i = 0; i < linea.length; i += 1) {
    const c = linea[i];
    if (entreComillas) {
      if (c === '"' && linea[i + 1] === '"') {
        actual += '"';
        i += 1;
      } else if (c === '"') {
        entreComillas = false;
      } else {
        actual += c;
      }
    } else if (c === '"') {
      entreComillas = true;
    } else if (c === separador) {
      campos.push(actual);
      actual = "";
    } else {
      actual += c;
    }
  }
  campos.push(actual);
  return campos;
}

/**
 * Lee y valida el CSV de socios activos de una cadena (nombre, email, sede). Función pura:
 * la sede se resuelve después contra las sedes de la cadena, y los duplicados con la base, en el servidor.
 */
export function leerCsvSocios(texto: string): Resultado<ListadoSocios, ErrorArchivoCsv> {
  if (new TextEncoder().encode(texto).length > MAX_BYTES_CSV) return fallo("ARCHIVO_DEMASIADO_GRANDE");

  const lineas = texto.replace(/^\uFEFF/, "").split(/\r?\n/);
  const encabezado = lineas[0] ?? "";
  if (encabezado.trim() === "") return fallo("ARCHIVO_VACIO");

  const separador = (encabezado.match(/;/g)?.length ?? 0) > (encabezado.match(/,/g)?.length ?? 0) ? ";" : ",";
  const columnas = partirLinea(encabezado, separador).map((c) => c.trim().toLowerCase());
  const indice = { nombre: columnas.indexOf("nombre"), email: columnas.indexOf("email"), sede: columnas.indexOf("sede") };
  if (indice.nombre < 0 || indice.email < 0 || indice.sede < 0) return fallo("COLUMNAS_FALTANTES");

  const conDatos = lineas.map((linea, i) => ({ linea, numero: i + 1 })).slice(1).filter(({ linea }) => linea.trim() !== "");
  if (conDatos.length > MAX_FILAS_CSV) return fallo("DEMASIADAS_FILAS");

  const filas: FilaSocioCsv[] = [];
  const errores: ErrorFilaCsv[] = [];
  const primeraLinea = new Map<string, number>();

  for (const { linea, numero } of conDatos) {
    const campos = partirLinea(linea, separador);
    const fila: FilaSocioCsv = {
      linea: numero,
      nombre: (campos[indice.nombre] ?? "").trim(),
      email: (campos[indice.email] ?? "").trim().toLowerCase(),
      sede: (campos[indice.sede] ?? "").trim(),
    };

    if (fila.nombre === "" || fila.nombre.length > 120) {
      errores.push({ ...fila, motivo: "NOMBRE_VACIO" });
    } else if (!emailValido.safeParse(fila.email).success) {
      errores.push({ ...fila, motivo: "EMAIL_INVALIDO" });
    } else if (fila.sede === "") {
      errores.push({ ...fila, motivo: "SEDE_VACIA" });
    } else if (primeraLinea.has(fila.email)) {
      errores.push({ ...fila, motivo: "EMAIL_REPETIDO", lineaOriginal: primeraLinea.get(fila.email) });
    } else {
      primeraLinea.set(fila.email, fila.linea);
      filas.push(fila);
    }
  }

  return exito({ filas, errores });
}
