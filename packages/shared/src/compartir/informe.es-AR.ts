// C-32: textos y formato del PDF (mockups 7 a 11). Kilos y metros, nunca libras (regla dura 7).

const enUtc = (opciones: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("es-AR", { timeZone: "UTC", ...opciones });
  return (iso: string) => f.format(new Date(`${iso}T00:00:00Z`));
};
const diaDeSemana = enUtc({ weekday: "long" });
export const fechaCorta = enUtc({ day: "numeric", month: "numeric" });
export const fechaCompleta = enUtc({ day: "numeric", month: "numeric", year: "numeric" });
export const fechaLarga = (iso: string) => `${diaDeSemana(iso)} ${fechaCompleta(iso)}`;
export const fechaDeDiaDeInforme = (iso: string) => `${diaDeSemana(iso)} ${fechaCorta(iso)}`;

export function horaDeGeneracion(momento: Date, zonaHoraria: string): { fecha: string; hora: string } {
  return {
    fecha: new Intl.DateTimeFormat("es-AR", { timeZone: zonaHoraria, day: "numeric", month: "numeric", year: "numeric" }).format(momento),
    hora: new Intl.DateTimeFormat("es-AR", { timeZone: zonaHoraria, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(momento),
  };
}

const numeros = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1, useGrouping: true });
export const numeroDeInforme = (n: number) => numeros.format(n);

export function duracionDeInforme(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  return minutos >= 60 ? `${Math.floor(minutos / 60)} h ${minutos % 60} min` : `${minutos} min`;
}

export interface SerieDeInforme {
  pesoKg: number | null;
  reps: number | null;
  duracionS: number | null;
  distanciaM: number | null;
}

export function serieDeInforme(serie: SerieDeInforme | null): string {
  if (!serie) return "—";
  const partes: string[] = [];
  if (serie.pesoKg != null && serie.pesoKg > 0) partes.push(`${numeroDeInforme(serie.pesoKg)} kg`);
  if (serie.reps != null) partes.push(partes.length ? `× ${serie.reps}` : `${serie.reps} reps`);
  const distancia = serie.distanciaM != null && serie.distanciaM > 0 ? serie.distanciaM : null;
  if (distancia !== null) {
    partes.push(distancia >= 1000 ? `${numeroDeInforme(distancia / 1000)} km` : `${numeroDeInforme(distancia)} m`);
  }
  if (serie.duracionS != null && serie.duracionS > 0) {
    const minutos = Math.floor(serie.duracionS / 60);
    const segundos = serie.duracionS % 60;
    const tiempo = [minutos ? `${minutos} min` : "", segundos ? `${segundos} s` : ""].filter(Boolean).join(" ");
    partes.push(distancia !== null ? `· ${tiempo}` : tiempo);
  }
  return partes.join(" ") || "—";
}

export const textosInforme = {
  titulo: "Informe de alimentación y entrenamiento",
  tituloArchivo: (desde: string, hasta: string) => `Informe ${desde} – ${hasta}`,
  rango: (desde: string, hasta: string, dias: number) => `Del ${desde} al ${hasta} · ${dias} días`,
  generado: (fecha: string, hora: string, cadena: string) => `Generado el ${fecha} a las ${hora} desde la app de ${cadena}.`,
  incluye: "Incluye",
  secciones: { comidas: "Comidas y agua", fotos: "Fotos de los platos", peso: "Peso corporal", entrenamientos: "Entrenamientos" },
  datosDeSalud: "Contiene datos de salud.",
  aviso: "Lo compartió la persona titular de estos datos. No lo reenvíes sin su permiso. Los valores son los que la persona registró; algunos son estimaciones.",
  fotosOmitidas: (incluidas: number, afuera: number) => `Se incluyen las ${incluidas} fotos más recientes; quedaron afuera ${afuera}.`,
  sinNutricion: "Las comidas, el agua y las fotos no se incluyen porque la persona no tiene activo el registro nutricional.",
  pagina: (n: number, total: number) => `página ${n} de ${total}`,
  resumen: "Resumen",
  promediosSobre: "Promedios sobre los días con comidas registradas.",
  semana: "Semana",
  dias: "Días",
  kcal: "kcal",
  proteinas: "Proteínas",
  carbohidratos: "Carbohidratos",
  grasas: "Grasas",
  deDias: (registrados: number, total: number) => `${registrados} de ${total}`,
  rangoCompleto: "Rango",
  metaPromedio: "Meta (promedio)",
  semanasIncompletas: "Las semanas incompletas solo cuentan los días del rango.",
  peso: "Peso corporal",
  pesoAlEntrenar: "Registrado al entrenar.",
  fecha: "Fecha",
  kg: "kg",
  variacion: (kg: string, dias: number) => `Variación: ${kg} kg en ${dias} días.`,
  entrenamientos: "Entrenamientos",
  sesiones: "Sesiones",
  tiempoTotal: "Tiempo total",
  volumenTotal: "Volumen total",
  diasEntrenados: "Días entrenados",
  detalleAlFinal: "El detalle de cada sesión está al final.",
  comidas: "Comidas",
  diaDeEntreno: "día de entreno",
  diaDeDescanso: "día de descanso",
  sinComidas: "sin comidas registradas",
  totalContraMeta: (total: string, meta: string) => `${total} de ${meta} kcal`,
  total: (kcal: string) => `${kcal} kcal`,
  macro: (letra: string, total: string, meta: string | null) => (meta ? `${letra} ${total} de ${meta} g` : `${letra} ${total} g`),
  agua: (ml: string, meta: string | null) => (meta ? `agua ${ml} de ${meta} ml` : `agua ${ml} ml`),
  p: "P",
  c: "C",
  g: "G",
  gramos: "g",
  foto: "foto",
  ejercicio: "Ejercicio",
  series: "Series",
  mejorSerie: "Mejor serie",
  sinCalentamiento: "No se incluyen series de calentamiento ni notas.",
} as const;
