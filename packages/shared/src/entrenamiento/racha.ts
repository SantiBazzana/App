const MS_POR_DIA = 86_400_000;
const formatos = new Map<string, Intl.DateTimeFormat>();

function formatoFecha(zonaHoraria: string): Intl.DateTimeFormat {
  let formato = formatos.get(zonaHoraria);
  if (!formato) {
    formato = new Intl.DateTimeFormat("en-CA", {
      timeZone: zonaHoraria,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    formatos.set(zonaHoraria, formato);
  }
  return formato;
}

/** Día local (cantidad de días desde 1970-01-01) de un instante en una zona IANA. */
function diaLocal(instante: Date, zonaHoraria: string): number {
  const partes = formatoFecha(zonaHoraria).formatToParts(instante);
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value);
  return Date.UTC(valor("year"), valor("month") - 1, valor("day")) / MS_POR_DIA;
}

/** Fecha local `AAAA-MM-DD` de un instante en una zona IANA. */
export function fechaLocal(instante: Date, zonaHoraria: string): string {
  return fechaDeDia(diaLocal(instante, zonaHoraria));
}

/** Día (cantidad de días desde 1970-01-01) → `AAAA-MM-DD`. */
export function fechaDeDia(dia: number): string {
  return new Date(dia * MS_POR_DIA).toISOString().slice(0, 10);
}

/** Lunes (`AAAA-MM-DD`) de una semana local devuelta por `semanaLocal`. */
export function lunesDeSemana(semana: number): string {
  return fechaDeDia(semana * 7 - 3);
}

/**
 * Índice de la semana local (lunes a domingo) de un instante (RN-PR-03, SU-13).
 * El 1970-01-01 fue jueves: sumando 3 días, cada bloque de 7 empieza un lunes.
 */
export function semanaLocal(instante: Date, zonaHoraria: string): number {
  return Math.floor((diaLocal(instante, zonaHoraria) + 3) / 7);
}

/**
 * Semanas consecutivas con al menos un entrenamiento. Si la semana en curso todavía no tiene
 * entrenamientos, no corta la racha: se cuenta desde la semana anterior.
 * `ahora` se recibe como parámetro para que el cálculo sea determinista.
 */
export function rachaSemanal(
  entrenamientos: readonly Date[],
  ahora: Date,
  zonaHoraria: string,
): number {
  const semanas = new Set(entrenamientos.map((f) => semanaLocal(f, zonaHoraria)));
  const actual = semanaLocal(ahora, zonaHoraria);
  let semana = semanas.has(actual) ? actual : actual - 1;
  let racha = 0;
  while (semanas.has(semana)) {
    racha += 1;
    semana -= 1;
  }
  return racha;
}
