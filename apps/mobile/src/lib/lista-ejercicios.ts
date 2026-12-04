/** Ayudas de presentación de la biblioteca (C-11 D3 y D4): resaltado, letras A–Z y chips de filtro. */

/** Normaliza carácter por carácter (sin acentos, minúsculas) para conservar las posiciones. */
function normalizarPorCaracter(texto: string): string {
  return Array.from(texto, (c) => c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().charAt(0) || c).join("");
}

export interface Tramo {
  texto: string;
  marcado: boolean;
}

/** Parte el nombre en tramos, marcando la primera coincidencia exacta (sin acentos ni mayúsculas). */
export function resaltar(nombre: string, busqueda: string): Tramo[] {
  const buscado = normalizarPorCaracter(busqueda.trim());
  const desde = buscado ? normalizarPorCaracter(nombre).indexOf(buscado) : -1;
  if (desde < 0) return [{ texto: nombre, marcado: false }];
  const hasta = desde + buscado.length;
  return [
    { texto: nombre.slice(0, desde), marcado: false },
    { texto: nombre.slice(desde, hasta), marcado: true },
    { texto: nombre.slice(hasta), marcado: false },
  ].filter((t) => t.texto.length > 0);
}

/** Letra de la sección A–Z: sin acento, Ñ aparte y "#" para lo que no empieza con una letra. */
export function letraDe(nombre: string): string {
  const primera = nombre.trim().charAt(0);
  if (primera.toLowerCase() === "ñ") return "Ñ";
  const base = normalizarPorCaracter(primera).toUpperCase();
  return /^[A-Z]$/.test(base) ? base : "#";
}

export type ItemLista<T> = { tipo: "letra"; letra: string } | { tipo: "ejercicio"; ejercicio: T };

/** Intercala una cabecera por letra en una lista ya ordenada alfabéticamente. */
export function conLetras<T extends { id: string; nombre: string }>(ejercicios: readonly T[]): ItemLista<T>[] {
  const items: ItemLista<T>[] = [];
  let anterior: string | null = null;
  for (const ejercicio of ejercicios) {
    const letra = letraDe(ejercicio.nombre);
    if (letra !== anterior) items.push({ tipo: "letra", letra });
    items.push({ tipo: "ejercicio", ejercicio });
    anterior = letra;
  }
  return items;
}

/** Texto del chip: el nombre del filtro, el valor elegido o "primero +N". */
export function etiquetaFiltro(nombre: string, elegidos: readonly string[]): string {
  const [primero] = elegidos;
  if (primero === undefined) return nombre;
  return elegidos.length === 1 ? primero : `${primero} +${elegidos.length - 1}`;
}

/** El nombre contiene la búsqueda, sin acentos ni mayúsculas (C-16, D9: ejercicios guardados sin conexión). */
export function coincide(nombre: string, busqueda: string): boolean {
  const buscado = normalizarPorCaracter(busqueda.trim());
  return !buscado || normalizarPorCaracter(nombre).includes(buscado);
}
