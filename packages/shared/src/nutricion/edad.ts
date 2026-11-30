/** Fecha de calendario en formato ISO `AAAA-MM-DD` (sin hora ni zona). */
export type FechaISO = string;

function partes(fecha: FechaISO): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!m) throw new Error(`Fecha inválida, se espera AAAA-MM-DD: ${fecha}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Edad en años cumplidos a la fecha de referencia. */
export function calcularEdad(fechaNacimiento: FechaISO, referencia: FechaISO): number {
  const [an, mn, dn] = partes(fechaNacimiento);
  const [ar, mr, dr] = partes(referencia);
  const yaCumplio = mr > mn || (mr === mn && dr >= dn);
  return ar - an - (yaCumplio ? 0 : 1);
}

export const MAYORIA_DE_EDAD = 18;
