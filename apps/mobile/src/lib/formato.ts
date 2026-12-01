import { mostrarPeso, type UnidadPeso } from "@app/shared";
import { t } from "@/i18n/t";

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

/** Peso guardado en kg → texto en la unidad del socio (regla dura 7: la conversión es solo de presentación). */
export function formatearPeso(kg: number, unidad: UnidadPeso): string {
  return `${numero.format(mostrarPeso(kg, unidad))} ${t(`unidades.${unidad}`)}`;
}
