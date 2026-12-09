import type { TipoEjercicio, TipoSerie, UnidadPeso } from "../dominio/enums";
import { fechaLocal } from "../entrenamiento/racha";
import { kgALb } from "../unidades/unidades";
import { redondear } from "../util/redondear";

/** Una serie del historial, venga del servidor o del teléfono (design.md D3). Peso en kg, duración en s, distancia en m. */
export interface FilaHistorial {
  /** Instante ISO de inicio del entrenamiento. */
  inicio: string;
  titulo: string | null;
  ejercicioNombre: string | null;
  tipoEjercicio: TipoEjercicio;
  numero: number;
  tipoSerie: TipoSerie;
  pesoKg: number | null;
  reps: number | null;
  duracionS: number | null;
  distanciaM: number | null;
  rpe: number | null;
  rir: number | null;
}

/** Textos visibles del archivo: los pasa la app desde i18n (regla dura 10). */
export interface EncabezadosHistorial {
  fecha: string;
  entrenamiento: string;
  ejercicio: string;
  tipoEjercicio: string;
  serie: string;
  tipoSerie: string;
  pesoKg: string;
  pesoLb: string;
  repeticiones: string;
  duracion: string;
  distancia: string;
  rpe: string;
  rir: string;
}

export interface OpcionesCsvHistorial {
  unidadPeso: UnidadPeso;
  /** Zona IANA del teléfono. */
  zona: string;
  encabezados: EncabezadosHistorial;
  etiquetasTipoSerie: Record<TipoSerie, string>;
  etiquetasTipoEjercicio: Record<TipoEjercicio, string>;
}

const BOM = "﻿";
const SEPARADOR = ";";
const FIN_DE_LINEA = "\r\n";
const DECIMALES_PESO = 2;

const formatosHora = new Map<string, Intl.DateTimeFormat>();

function horaLocal(instante: Date, zona: string): string {
  let formato = formatosHora.get(zona);
  if (!formato) {
    formato = new Intl.DateTimeFormat("en-GB", { timeZone: zona, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    formatosHora.set(zona, formato);
  }
  return formato.format(instante);
}

/** `AAAA-MM-DD HH:mm` en la zona dada. */
function fechaHoraLocal(iso: string, zona: string): string {
  const instante = new Date(iso);
  return `${fechaLocal(instante, zona)} ${horaLocal(instante, zona)}`;
}

/** Coma decimal, sin separador de miles ni ceros de más. */
function numero(valor: number | null): string {
  return valor === null ? "" : String(valor).replace(".", ",");
}

function texto(valor: string | null): string {
  if (valor === null) return "";
  return /[;"\r\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;
}

function peso(kg: number | null, unidad: UnidadPeso): number | null {
  if (kg === null) return null;
  return redondear(unidad === "lb" ? kgALb(kg) : kg, DECIMALES_PESO);
}

/** CSV del historial: UTF-8 con BOM, `;`, coma decimal y CRLF, para abrir en planillas en español (D3). */
export function historialACsv(filas: readonly FilaHistorial[], opciones: OpcionesCsvHistorial): string {
  const e = opciones.encabezados;
  const encabezado = [
    e.fecha,
    e.entrenamiento,
    e.ejercicio,
    e.tipoEjercicio,
    e.serie,
    e.tipoSerie,
    opciones.unidadPeso === "lb" ? e.pesoLb : e.pesoKg,
    e.repeticiones,
    e.duracion,
    e.distancia,
    e.rpe,
    e.rir,
  ].map(texto);
  const cuerpo = filas.map((f) =>
    [
      fechaHoraLocal(f.inicio, opciones.zona),
      texto(f.titulo),
      texto(f.ejercicioNombre),
      texto(opciones.etiquetasTipoEjercicio[f.tipoEjercicio]),
      numero(f.numero),
      texto(opciones.etiquetasTipoSerie[f.tipoSerie]),
      numero(peso(f.pesoKg, opciones.unidadPeso)),
      numero(f.reps),
      numero(f.duracionS),
      numero(f.distanciaM),
      numero(f.rpe),
      numero(f.rir),
    ].join(SEPARADOR),
  );
  return BOM + [encabezado.join(SEPARADOR), ...cuerpo].map((l) => l + FIN_DE_LINEA).join("");
}

/** `historial-AAAA-MM-DD.csv` con la fecha local. */
export function nombreArchivoHistorial(fecha: Date, zona: string): string {
  return `historial-${fechaLocal(fecha, zona)}.csv`;
}
