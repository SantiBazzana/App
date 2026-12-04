import {
  formatearDuracion,
  kmAM,
  mostrarDistancia,
  mostrarPeso,
  pesoIngresadoAKg,
  type CampoSerie,
  type TipoEjercicio,
  type TipoSerie,
  type UnidadPeso,
} from "@app/shared";
import { t } from "@/i18n/t";
import type { SerieAnterior, SerieLocal } from "@/offline/tipos";

/**
 * Funciones puras de la pantalla de la sesión (C-16, D1 y D7): columnas por tipo, formato de
 * "Anterior", etiquetas de las series y lectura de lo que el socio escribe. Las conversiones de
 * unidades son las de `@app/shared` (regla dura 6); acá solo se componen.
 */

/** Una columna de valores de la tabla de series. */
export type Columna = "peso" | "lastre" | "asistencia" | "reps" | "tiempo" | "km" | "metros";

const COLUMNAS: Record<TipoEjercicio, readonly Columna[]> = {
  peso_reps: ["peso", "reps"],
  reps_peso_corporal: ["reps"],
  peso_corporal_lastre: ["lastre", "reps"],
  peso_corporal_asistido: ["asistencia", "reps"],
  duracion: ["tiempo"],
  duracion_peso: ["peso", "tiempo"],
  distancia_duracion: ["km", "tiempo"],
  peso_distancia: ["peso", "metros"],
};

const CAMPO: Record<Columna, CampoSerie> = {
  peso: "pesoKg",
  lastre: "pesoKg",
  asistencia: "pesoKg",
  reps: "reps",
  tiempo: "duracionS",
  km: "distanciaM",
  metros: "distanciaM",
};

/** Columnas de valores de un tipo de ejercicio (RN-EJ-03), en el orden en que se muestran. */
export function columnasDe(tipo: TipoEjercicio): readonly Columna[] {
  return COLUMNAS[tipo];
}

export const campoDe = (columna: Columna): CampoSerie => CAMPO[columna];

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1, useGrouping: false });
const SIGNO: Partial<Record<Columna, string>> = { lastre: "+", asistencia: "−" };

type Valores = Partial<Pick<SerieLocal, CampoSerie>>;

/** Valor de una celda en la unidad del socio, o vacío. */
export function valorEnCelda(serie: Valores, columna: Columna, unidad: UnidadPeso): string {
  const valor = serie[campoDe(columna)];
  if (valor == null) return "";
  switch (columna) {
    case "peso":
    case "lastre":
    case "asistencia":
      return numero.format(mostrarPeso(valor, unidad));
    case "tiempo":
      return formatearDuracion(valor);
    case "km":
      return numero.format(mostrarDistancia(valor));
    default:
      return numero.format(valor);
  }
}

/** Una parte de "Anterior": "+10 kg", "3 km", "1:00", "20 m" o las repeticiones. */
function parteAnterior(a: SerieAnterior, columna: Columna, unidad: UnidadPeso): string | null {
  if (a[campoDe(columna)] == null) return null;
  const valor = valorEnCelda(a, columna, unidad);
  switch (columna) {
    case "peso":
    case "lastre":
    case "asistencia":
      return `${SIGNO[columna] ?? ""}${valor} ${t(`unidades.${unidad}`)}`;
    case "km":
      return `${valor} km`;
    case "metros":
      return `${valor} m`;
    default:
      return valor;
  }
}

/** Lo hecho la última vez en esa posición, con el formato del tipo (RN-EN-02); un guion si no hay. */
export function formatearAnterior(a: SerieAnterior | undefined, tipo: TipoEjercicio, unidad: UnidadPeso): string {
  if (!a) return t("sesion.sinAnterior");
  const columnas = columnasDe(tipo);
  const partes = columnas.map((c) => parteAnterior(a, c, unidad));
  if (partes.every((p) => p == null)) return t("sesion.sinAnterior");
  if (columnas.length === 1 && columnas[0] === "reps") return t("sesion.repsCorto", { n: partes[0] ?? "" });
  const separador = columnas.at(-1) === "reps" ? " × " : " · ";
  return partes.filter((p): p is string => p != null).join(separador);
}

const LETRA: Record<Exclude<TipoSerie, "normal">, string> = { calentamiento: "C", fallo: "F", drop: "D" };

/** "C", "1", "2", "F": las normales se numeran sin contar las de otro tipo. */
export function etiquetasDeSeries(tipos: readonly TipoSerie[]): string[] {
  let n = 0;
  return tipos.map((tipo) => (tipo === "normal" ? String(++n) : LETRA[tipo]));
}

export type MotivoInvalido = "peso" | "reps" | "tiempo" | "distancia";
export type ValorLeido = { ok: true; campo: CampoSerie; valor: number | null } | { ok: false; motivo: MotivoInvalido };

const MAX_PESO_KG = 1000;
const MAX_REPS = 999;
const MAX_DURACION_S = 86_400;
const MAX_DISTANCIA_M = 1_000_000;

const decimal = (texto: string): number | null => {
  if (!/^\d+([.,]\d+)?$/.test(texto)) return null;
  return Number(texto.replace(",", "."));
};

/** "m:ss", "h:mm:ss" o minutos → segundos. */
function segundosDe(texto: string): number | null {
  if (/^\d+(:\d{1,2}){1,2}$/.test(texto)) {
    const partes = texto.split(":").map(Number);
    if (partes.slice(1).some((p) => p > 59)) return null;
    return partes.reduce((total, p) => total * 60 + p, 0);
  }
  const minutos = decimal(texto);
  return minutos == null ? null : Math.round(minutos * 60);
}

const MOTIVO: Record<Columna, MotivoInvalido> = {
  peso: "peso",
  lastre: "peso",
  asistencia: "peso",
  reps: "reps",
  tiempo: "tiempo",
  km: "distancia",
  metros: "distancia",
};

/** Lo que el socio escribió en una celda → valor a guardar en kg, segundos o metros (D7). */
export function leerValor(texto: string, columna: Columna, unidad: UnidadPeso): ValorLeido {
  const campo = campoDe(columna);
  const limpio = texto.trim();
  if (limpio === "") return { ok: true, campo, valor: null };
  const invalido: ValorLeido = { ok: false, motivo: MOTIVO[columna] };
  let valor: number | null;
  switch (columna) {
    case "peso":
    case "lastre":
    case "asistencia": {
      const escrito = decimal(limpio);
      valor = escrito == null ? null : pesoIngresadoAKg(escrito, unidad);
      if (valor != null && valor > MAX_PESO_KG) valor = null;
      break;
    }
    case "reps": {
      const escrito = decimal(limpio);
      valor = escrito != null && Number.isInteger(escrito) && escrito >= 1 && escrito <= MAX_REPS ? escrito : null;
      break;
    }
    case "tiempo": {
      const s = segundosDe(limpio);
      valor = s != null && s >= 1 && s <= MAX_DURACION_S ? s : null;
      break;
    }
    case "km":
    case "metros": {
      const escrito = decimal(limpio);
      const m = escrito == null ? null : columna === "km" ? kmAM(escrito) : escrito;
      valor = m != null && m <= MAX_DISTANCIA_M ? m : null;
      break;
    }
  }
  return valor == null ? invalido : { ok: true, campo, valor };
}

/** Series marcadas y sin marcar de toda la sesión (D4). */
export function conteoDeSeries(ejercicios: readonly { series: readonly { completada: boolean }[] }[]): {
  marcadas: number;
  sinMarcar: number;
} {
  const series = ejercicios.flatMap((e) => e.series);
  const marcadas = series.filter((s) => s.completada).length;
  return { marcadas, sinMarcar: series.length - marcadas };
}
