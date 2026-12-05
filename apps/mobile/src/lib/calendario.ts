/** Grilla del calendario del progreso (C-18, D9): seis semanas de lunes a domingo. */

export interface Mes {
  anio: number;
  /** 1 a 12. */
  mes: number;
}

export interface CeldaCalendario {
  fecha: string;
  dia: number;
  delMes: boolean;
}

const MS_POR_DIA = 86_400_000;

export function celdasDelMes({ anio, mes }: Mes): CeldaCalendario[] {
  const primero = Date.UTC(anio, mes - 1, 1);
  // getUTCDay: 0 domingo … 6 sábado → días desde el lunes.
  const desdeLunes = (new Date(primero).getUTCDay() + 6) % 7;
  const inicio = primero - desdeLunes * MS_POR_DIA;
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicio + i * MS_POR_DIA);
    return { fecha: d.toISOString().slice(0, 10), dia: d.getUTCDate(), delMes: d.getUTCMonth() === mes - 1 };
  });
}

/** Mes de una fecha `AAAA-MM-DD`. */
export function mesDe(fecha: string): Mes {
  const [anio, mes] = fecha.split("-").map(Number);
  return { anio: anio!, mes: mes! };
}

export function sumarMeses({ anio, mes }: Mes, n: number): Mes {
  const total = anio * 12 + (mes - 1) + n;
  return { anio: Math.floor(total / 12), mes: (total % 12) + 1 };
}

export function mesesEntre(desde: Mes, hasta: Mes): number {
  return hasta.anio * 12 + hasta.mes - (desde.anio * 12 + desde.mes);
}

const formatoMes = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" });

export function tituloDelMes({ anio, mes }: Mes): string {
  const texto = formatoMes.format(new Date(Date.UTC(anio, mes - 1, 1))).replace(" de ", " ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
