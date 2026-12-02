import { CAMPOS_POR_TIPO_EJERCICIO, type TipoEjercicio, type UnidadPeso } from "../dominio/enums";
import { etiquetas } from "../dominio/etiquetas.es-AR";
import { mAKm, mostrarPeso } from "../unidades/unidades";
import { redondear } from "../util/redondear";

const t = etiquetas.resumenRutina;
const SEPARADOR = " · ";
const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/** Objetivos tal como vienen de la base o del editor (kg, segundos y metros). */
export type ObjetivosRutina = {
  seriesObjetivo?: number | null;
  repsObjetivo?: number | null;
  repsMin?: number | null;
  repsMax?: number | null;
  pesoObjetivoKg?: number | null;
  duracionObjetivoS?: number | null;
  distanciaObjetivoM?: number | null;
  descansoS?: number | null;
};

/** Segundos → "0:30", "1:30" o "1:02:05". */
export function formatearDuracion(segundos: number): string {
  const total = Math.max(0, Math.round(segundos));
  const horas = Math.floor(total / 3600);
  const minutos = Math.floor((total % 3600) / 60);
  const seg = String(total % 60).padStart(2, "0");
  return horas > 0 ? `${horas}:${String(minutos).padStart(2, "0")}:${seg}` : `${minutos}:${seg}`;
}

function formatearDistancia(m: number): string {
  return m >= 1000 ? `${numero.format(redondear(mAKm(m), 1))} km` : `${numero.format(m)} m`;
}

/**
 * Una línea con los objetivos de un ejercicio de la rutina, solo con los campos de su tipo
 * (RN-EJ-03) y el peso en la unidad del socio (regla dura 7: el valor guardado sigue en kg).
 */
export function resumenObjetivos(obj: ObjetivosRutina, tipo: TipoEjercicio, unidad: UnidadPeso): string {
  const campos: readonly string[] = CAMPOS_POR_TIPO_EJERCICIO[tipo];
  const partes: string[] = [];
  if (obj.seriesObjetivo != null) partes.push(`${obj.seriesObjetivo} ${obj.seriesObjetivo === 1 ? t.serie : t.series}`);
  if (campos.includes("reps")) {
    if (obj.repsObjetivo != null) partes.push(`${obj.repsObjetivo} ${t.reps}`);
    else if (obj.repsMin != null && obj.repsMax != null) partes.push(`${obj.repsMin}–${obj.repsMax} ${t.reps}`);
  }
  if (campos.includes("pesoKg") && obj.pesoObjetivoKg != null) {
    const signo = tipo === "peso_corporal_lastre" ? "+" : tipo === "peso_corporal_asistido" ? "−" : "";
    partes.push(`${signo}${numero.format(mostrarPeso(obj.pesoObjetivoKg, unidad))} ${unidad}`);
  }
  if (campos.includes("distanciaM") && obj.distanciaObjetivoM != null) partes.push(formatearDistancia(obj.distanciaObjetivoM));
  if (campos.includes("duracionS") && obj.duracionObjetivoS != null) partes.push(formatearDuracion(obj.duracionObjetivoS));
  if (obj.descansoS != null) {
    partes.push(obj.descansoS === 0 ? t.sinDescanso : `${t.descanso} ${formatearDuracion(obj.descansoS)}`);
  }
  return partes.join(SEPARADOR);
}

/** "Press de banca, Jalón al pecho y 2 más", a partir de los primeros nombres y el total. */
export function resumenDeEjercicios(primeros: readonly string[], cantidad: number): string {
  if (cantidad === 0 || primeros.length === 0) return t.sinEjercicios;
  const resto = cantidad - primeros.length;
  return resto > 0 ? `${primeros.join(", ")} ${t.y} ${resto} ${t.mas}` : primeros.join(", ");
}
