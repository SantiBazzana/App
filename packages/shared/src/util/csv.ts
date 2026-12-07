/** Parte una línea CSV respetando comillas (RFC 4180: "" dentro de comillas es una comilla). */
export function partirLineaCsv(linea: string, separador: string): string[] {
  const campos: string[] = [];
  let actual = "";
  let entreComillas = false;
  for (let i = 0; i < linea.length; i += 1) {
    const c = linea[i];
    if (entreComillas) {
      if (c === '"' && linea[i + 1] === '"') {
        actual += '"';
        i += 1;
      } else if (c === '"') {
        entreComillas = false;
      } else {
        actual += c;
      }
    } else if (c === '"') {
      entreComillas = true;
    } else if (c === separador) {
      campos.push(actual);
      actual = "";
    } else {
      actual += c;
    }
  }
  campos.push(actual);
  return campos;
}

/** Índice de cada columna de un encabezado CSV, por nombre en minúsculas (−1 si falta). */
export function indicesDeColumnas<K extends string>(encabezado: string, separador: string, nombres: readonly K[]): Record<K, number> {
  const columnas = partirLineaCsv(encabezado.replace(/^\uFEFF/, ""), separador).map((c) => c.trim().toLowerCase());
  return Object.fromEntries(nombres.map((n) => [n, columnas.indexOf(n)])) as Record<K, number>;
}
