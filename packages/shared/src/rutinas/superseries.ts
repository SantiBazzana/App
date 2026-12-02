// Superseries de una rutina (design.md D7): funciones puras sobre la lista en orden.
// Un grupo son ejercicios contiguos con el mismo `grupoSuperserie`; un grupo de uno no existe.

export type ConGrupo = { grupoSuperserie: number | null };

export type Segmento = { tipo: "suelto" | "superserie" | "circuito"; indices: number[] };

/** Tramos contiguos de la lista: sueltos, superseries (2) y circuitos (3 o más). */
export function segmentosDeRutina(lista: readonly ConGrupo[]): Segmento[] {
  const segmentos: Segmento[] = [];
  let i = 0;
  while (i < lista.length) {
    const grupo = lista[i]?.grupoSuperserie ?? null;
    let fin = i + 1;
    if (grupo != null) {
      while (fin < lista.length && lista[fin]?.grupoSuperserie === grupo) fin++;
    }
    const indices = Array.from({ length: fin - i }, (_, k) => i + k);
    const tipo = indices.length >= 3 ? "circuito" : indices.length === 2 ? "superserie" : "suelto";
    segmentos.push({ tipo, indices });
    i = fin;
  }
  return segmentos;
}

/**
 * Deja los grupos coherentes: cada tramo contiguo de dos o más es un grupo, numerado 1, 2, 3 en
 * el orden de la lista; un ejercicio que quedó solo pierde el grupo.
 */
export function normalizarSuperseries<T extends ConGrupo>(lista: readonly T[]): T[] {
  const resultado = lista.map((item) => ({ ...item }));
  let numero = 0;
  for (const { tipo, indices } of segmentosDeRutina(lista)) {
    const grupo = tipo === "suelto" ? null : ++numero;
    for (const i of indices) {
      const item = resultado[i];
      if (item) item.grupoSuperserie = grupo;
    }
  }
  return resultado;
}

/** Agrupa el ejercicio `i` con el siguiente; si el siguiente ya está en un grupo, se suma a ese. */
export function agruparConSiguiente<T extends ConGrupo>(lista: readonly T[], i: number): T[] {
  const actual = lista[i];
  const siguiente = lista[i + 1];
  if (!actual || !siguiente) return [...lista];
  const usados = lista.map((item) => item.grupoSuperserie ?? 0);
  const grupo = siguiente.grupoSuperserie ?? actual.grupoSuperserie ?? Math.max(0, ...usados) + 1;
  const copia = lista.map((item, k) => (k === i || k === i + 1 ? { ...item, grupoSuperserie: grupo } : item));
  return normalizarSuperseries(copia);
}

/** Saca el ejercicio `i` de su grupo; si el grupo queda con uno solo, se deshace. */
export function quitarDeSuperserie<T extends ConGrupo>(lista: readonly T[], i: number): T[] {
  const copia = lista.map((item, k) => (k === i ? { ...item, grupoSuperserie: null } : item));
  return normalizarSuperseries(copia);
}

/** Mueve un ejercicio de `desde` a `hasta` (subir, bajar o arrastrar) y acomoda los grupos. */
export function moverEjercicio<T extends ConGrupo>(lista: readonly T[], desde: number, hasta: number): T[] {
  if (desde < 0 || desde >= lista.length || hasta < 0 || hasta >= lista.length || desde === hasta) {
    return [...lista];
  }
  const copia = [...lista];
  const [item] = copia.splice(desde, 1);
  if (item) copia.splice(hasta, 0, item);
  return normalizarSuperseries(copia);
}
