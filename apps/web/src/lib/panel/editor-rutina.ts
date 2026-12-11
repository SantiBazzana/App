import {
  CAMPOS_POR_TIPO_EJERCICIO,
  ejercicioDeRutinaSchema,
  mostrarPeso,
  pesoIngresadoAKg,
  type EjercicioDeRutinaEntrada,
  type TipoEjercicio,
  type UnidadPeso,
} from "@app/shared";
import { textos } from "@/i18n/es-AR";

/**
 * Filas del editor de rutinas del panel (C-39, design D7). Los valores del formulario son texto; al
 * guardar se pasan a kg, segundos y metros (regla dura 7) y se validan con el mismo esquema que la app.
 * Sin dependencias del servidor: lo usa el componente cliente `EditorRutina`.
 */

export interface EjercicioDeLaFila {
  ejercicioId: string;
  nombre: string;
  /** "Barra · Cuádriceps", para la segunda línea. */
  detalle: string;
  tipoEjercicio: TipoEjercicio;
  borrado: boolean;
}

export interface FilaEditor extends EjercicioDeLaFila {
  /** Clave estable de la fila en la lista (el mismo ejercicio puede estar dos veces). */
  clave: string;
  grupoSuperserie: number | null;
  series: string;
  /** Con un solo valor (o los dos iguales) son reps fijas; con dos distintos, un rango. */
  repsMin: string;
  repsMax: string;
  peso: string;
  duracion: string;
  distancia: string;
  descanso: string;
  notas: string;
}

export type CampoObjetivo = "reps" | "peso" | "duracion" | "distancia";

const DE_CAMPO_SERIE = { reps: "reps", pesoKg: "peso", duracionS: "duracion", distanciaM: "distancia" } as const;

/** Orden en que se muestran los objetivos (mockup 4). */
const ORDEN: readonly CampoObjetivo[] = ["reps", "peso", "distancia", "duracion"];

/** Los objetivos propios del tipo (RN-EJ-03), además de series, descanso y notas que tienen todos. */
export function camposDeFila(tipo: TipoEjercicio): CampoObjetivo[] {
  const propios: readonly string[] = CAMPOS_POR_TIPO_EJERCICIO[tipo].map((c) => DE_CAMPO_SERIE[c]);
  return ORDEN.filter((c) => propios.includes(c));
}

export function filaNueva(e: EjercicioDeLaFila, clave: string): FilaEditor {
  return { ...e, clave, grupoSuperserie: null, series: "", repsMin: "", repsMax: "", peso: "", duracion: "", distancia: "", descanso: "", notas: "" };
}

interface Guardado extends EjercicioDeLaFila {
  grupoSuperserie: number | null;
  seriesObjetivo: number | null;
  pesoObjetivoKg: number | null;
  repsObjetivo: number | null;
  repsMin: number | null;
  repsMax: number | null;
  duracionObjetivoS: number | null;
  distanciaObjetivoM: number | null;
  descansoS: number | null;
  notas: string | null;
}

const aTexto = (v: number | null) => (v === null ? "" : String(v));

export function filaDesdeEjercicio(e: Guardado, unidad: UnidadPeso, clave: string): FilaEditor {
  return {
    ejercicioId: e.ejercicioId,
    nombre: e.nombre,
    detalle: e.detalle,
    tipoEjercicio: e.tipoEjercicio,
    borrado: e.borrado,
    clave,
    grupoSuperserie: e.grupoSuperserie,
    series: aTexto(e.seriesObjetivo),
    repsMin: aTexto(e.repsObjetivo ?? e.repsMin),
    repsMax: e.repsObjetivo === null ? aTexto(e.repsMax) : "",
    peso: e.pesoObjetivoKg === null ? "" : String(mostrarPeso(e.pesoObjetivoKg, unidad)),
    duracion: aTexto(e.duracionObjetivoS),
    distancia: aTexto(e.distanciaObjetivoM),
    descanso: aTexto(e.descansoS),
    notas: e.notas ?? "",
  };
}

/** Texto → número; vacío es null y lo que no es número queda NaN para que el esquema lo rechace. */
function numero(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function ejercicioParaGuardar(f: FilaEditor, unidad: UnidadPeso): EjercicioDeRutinaEntrada {
  const campos = camposDeFila(f.tipoEjercicio);
  const tiene = (c: CampoObjetivo) => campos.includes(c);
  const min = tiene("reps") ? numero(f.repsMin) : null;
  const max = tiene("reps") ? numero(f.repsMax) : null;
  const fijas = min === null || max === null || min === max;
  const peso = tiene("peso") ? numero(f.peso) : null;
  return {
    ejercicioId: f.ejercicioId,
    grupoSuperserie: f.grupoSuperserie,
    seriesObjetivo: numero(f.series),
    pesoObjetivoKg: peso === null || Number.isNaN(peso) ? peso : pesoIngresadoAKg(peso, unidad),
    repsObjetivo: fijas ? (min ?? max) : null,
    repsMin: fijas ? null : min,
    repsMax: fijas ? null : max,
    duracionObjetivoS: tiene("duracion") ? numero(f.duracion) : null,
    distanciaObjetivoM: tiene("distancia") ? numero(f.distancia) : null,
    descansoS: numero(f.descanso),
    notas: f.notas.trim() === "" ? null : f.notas,
  };
}

/** Errores por fila (clave → mensaje), con el mismo esquema que valida la app y el servidor. */
export function erroresDeFilas(filas: readonly FilaEditor[], unidad: UnidadPeso): Map<string, string> {
  const errores = new Map<string, string>();
  for (const f of filas) {
    const r = ejercicioDeRutinaSchema.safeParse(ejercicioParaGuardar(f, unidad));
    if (r.success) continue;
    const propio = r.error.issues.find((i) => i.code === "custom");
    errores.set(f.clave, propio?.message ?? textos.panel.rutinas.editor.valoresInvalidos);
  }
  return errores;
}
