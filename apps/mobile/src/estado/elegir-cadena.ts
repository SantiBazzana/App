export interface CadenaDelSocio {
  id: string;
  nombre: string;
}

/**
 * Spec cadena-activa: la última usada en el dispositivo si sigue activa; si no, la primera
 * por nombre (orden alfabético es-AR); sin cadenas, ninguna.
 */
export function elegirCadenaActiva(cadenas: readonly CadenaDelSocio[], ultimaUsada: string | null): string | null {
  if (cadenas.length === 0) return null;
  if (ultimaUsada && cadenas.some((c) => c.id === ultimaUsada)) return ultimaUsada;
  const ordenadas = [...cadenas].sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR"));
  return ordenadas[0]?.id ?? null;
}
