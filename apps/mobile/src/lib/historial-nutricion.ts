import type { DiaNutricion, FechaISO, PeriodoHistorial } from "@app/shared";
import { t, type ClaveTexto } from "@/i18n/t";
import { fechaDeIso } from "@/lib/fecha";
import { supabase } from "@/lib/supabase";

/** Historial nutricional (C-53, design D5): totales por día con ítems, como mucho 62 días. */
export async function traerDiasNutricion(gimnasioId: string, desde: FechaISO, hasta: FechaISO): Promise<DiaNutricion[]> {
  const { data, error } = await supabase.rpc("dias_nutricion", { p_gimnasio: gimnasioId, p_desde: desde, p_hasta: hasta });
  if (error) throw new Error(error.message);
  return (data ?? []).map((d) => ({
    fecha: d.fecha_local,
    kcal: d.kcal,
    proteinasG: d.proteinas_g,
    carbohidratosG: d.carbohidratos_g,
    grasasG: d.grasas_g,
  }));
}

const DIA_Y_MES = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long" });
const MES_Y_ANIO = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" });
const DIA_SEMANA = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric" });

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "30 de noviembre al 6 de diciembre" o "7 al 13 de diciembre". */
export function textoRango(p: PeriodoHistorial): string {
  const desde = fechaDeIso(p.desde);
  const hasta = fechaDeIso(p.hasta);
  const inicio = desde.getMonth() === hasta.getMonth() ? String(desde.getDate()) : DIA_Y_MES.format(desde);
  return t("historialNutricion.rangoSemana", { desde: inicio, hasta: DIA_Y_MES.format(hasta) });
}

/** Título del período: "Esta semana", "Semana pasada", un rango, o "Noviembre de 2026". */
export function tituloPeriodo(p: PeriodoHistorial, actual: PeriodoHistorial, anterior: PeriodoHistorial): string {
  if (p.tipo === "mes") return mayuscula(MES_Y_ANIO.format(fechaDeIso(p.desde)));
  if (p.desde === actual.desde) return t("historialNutricion.estaSemana");
  if (p.desde === anterior.desde) return t("historialNutricion.semanaPasada");
  return mayuscula(textoRango(p));
}

/** "Lunes 30" (lista de días del historial). */
export const textoDia = (fecha: FechaISO) => mayuscula(DIA_SEMANA.format(fechaDeIso(fecha)));

/** Etiquetas del eje: iniciales de lunes a domingo, o los días 1, 8, 15, 22 y 29 del mes. */
export function etiquetasDelEje(p: PeriodoHistorial, fechas: readonly FechaISO[]): string[] {
  if (p.tipo === "semana") return fechas.map((_, i) => t(`historialNutricion.diaCorto.d${i % 7}` as ClaveTexto));
  return fechas.map((f) => {
    const dia = Number(f.slice(8, 10));
    return dia % 7 === 1 ? String(dia) : "";
  });
}
