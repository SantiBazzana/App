import { formatearDuracion, mostrarDistancia, type EjercicioParaMetricas, type TipoRecord, type UnidadPeso } from "@app/shared";
import { t } from "@/i18n/t";
import type { EjercicioSinConexion } from "@/offline/cache-catalogo";
import type { EjercicioLocal } from "@/offline/tipos";
import type { ConsentimientoVigente } from "./consentimientos";
import { formatearPeso } from "./formato";

/**
 * C-17 (design D4, RN-EN-10, IN-02): un entrenamiento empieza visible para el entrenador solo si
 * el socio tiene vigente "compartir con el entrenador" y activó la preferencia. Ante la duda
 * (consentimientos sin cargar), privado. El RLS de C-14 igual exige el consentimiento.
 */
export function visibilidadInicial({
  cargados,
  vigentes,
  preferencia,
}: {
  cargados: boolean;
  vigentes: readonly ConsentimientoVigente[];
  preferencia: boolean;
}): boolean {
  return cargados && preferencia && vigentes.some((c) => c.tipo === "compartir_entrenador");
}

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/** Valor de un récord en la unidad del socio (la conversión es solo de presentación). */
export function valorDeRecord(tipo: TipoRecord, valor: number, unidad: UnidadPeso): string {
  switch (tipo) {
    case "mayor_peso":
    case "mejor_1rm":
    case "mayor_volumen_serie":
      return formatearPeso(valor, unidad);
    case "mas_reps":
      return t("resumen.reps", { n: valor });
    case "mayor_distancia":
      return t("resumen.km", { n: numero.format(mostrarDistancia(valor)) });
    case "menor_tiempo":
    case "mayor_duracion":
      return formatearDuracion(valor);
  }
}

/**
 * Las series vienen del entrenamiento local; los músculos, del catálogo guardado en el teléfono.
 * Un ejercicio que no está en el catálogo cuenta para volumen y series, pero no suma músculos (design, riesgos).
 */
export function ejerciciosDelResumen(
  ejercicios: readonly EjercicioLocal[],
  catalogo: readonly EjercicioSinConexion[],
): { todos: EjercicioParaMetricas[]; conMusculos: EjercicioParaMetricas[] } {
  const porId = new Map(catalogo.map((e) => [e.id, e]));
  const todos: EjercicioParaMetricas[] = [];
  const conMusculos: EjercicioParaMetricas[] = [];
  for (const e of ejercicios) {
    const info = porId.get(e.ejercicioId);
    const metricas: EjercicioParaMetricas = {
      tipo: e.tipoEjercicio,
      musculoPrimario: info?.musculoPrimario ?? "cuerpo_completo",
      musculosSecundarios: info?.musculosSecundarios ?? [],
      series: e.series,
    };
    todos.push(metricas);
    if (info) conMusculos.push(metricas);
  }
  return { todos, conMusculos };
}
