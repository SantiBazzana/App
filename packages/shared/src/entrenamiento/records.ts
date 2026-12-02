import type { TipoEjercicio, TipoRecord } from "../dominio/enums";
import type { SerieParaMetricas } from "./tipos";
import { estimar1RM } from "./uno-rm";
import { kilosEfectivos, serieCuenta, volumenSerie } from "./volumen";

export type RecordsDeSerie = Partial<Record<TipoRecord, number>>;

const TIPOS_CON_KILOS: ReadonlySet<TipoEjercicio> = new Set([
  "peso_reps",
  "peso_corporal_lastre",
  "peso_corporal_asistido",
  "duracion_peso",
  "peso_distancia",
]);
const TIPOS_CON_1RM: ReadonlySet<TipoEjercicio> = new Set([
  "peso_reps",
  "peso_corporal_lastre",
  "peso_corporal_asistido",
]);
const TIPOS_CON_REPS: ReadonlySet<TipoEjercicio> = new Set([...TIPOS_CON_1RM, "reps_peso_corporal"]);
const TIPOS_CON_DURACION: ReadonlySet<TipoEjercicio> = new Set(["duracion", "duracion_peso"]);
const TIPOS_CON_DISTANCIA: ReadonlySet<TipoEjercicio> = new Set(["distancia_duracion", "peso_distancia"]);

/**
 * Valores con los que una serie compite por cada récord (RN-PR-01, C-14 D7).
 * Solo cuentan series completadas que no son de calentamiento, y solo valores mayores que cero.
 * El servidor guarda el máximo histórico de cada tipo; la base tiene una copia probada con los
 * casos de `casos-paridad.json` (D6).
 */
export function recordsDeSerie(
  tipo: TipoEjercicio,
  serie: SerieParaMetricas,
  pesoCorporalKg: number | null,
): RecordsDeSerie {
  const records: RecordsDeSerie = {};
  if (!serieCuenta(serie)) return records;

  const reps = serie.reps ?? 0;
  if (TIPOS_CON_KILOS.has(tipo)) {
    const kilos = kilosEfectivos(tipo, serie, pesoCorporalKg);
    if (kilos.tipo === "kilos" && kilos.kg > 0) {
      records.mayor_peso = kilos.kg;
      if (TIPOS_CON_1RM.has(tipo)) {
        const unoRm = estimar1RM(kilos.kg, reps);
        if (unoRm != null) records.mejor_1rm = unoRm;
      }
    }
  }
  const volumen = volumenSerie(tipo, serie, pesoCorporalKg);
  if (volumen.cuenta && volumen.volumenKg > 0) records.mayor_volumen_serie = volumen.volumenKg;
  if (TIPOS_CON_REPS.has(tipo) && reps > 0) records.mas_reps = reps;

  const duracion = serie.duracionS ?? 0;
  if (TIPOS_CON_DURACION.has(tipo) && duracion > 0) records.mayor_duracion = duracion;

  const distancia = serie.distanciaM ?? 0;
  if (TIPOS_CON_DISTANCIA.has(tipo) && distancia > 0) records.mayor_distancia = distancia;
  return records;
}
