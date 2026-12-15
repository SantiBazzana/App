/**
 * Códigos de barras de productos (C-45, design D2). Sin dependencias: lo importan la app, la Edge
 * Function (Deno) y la web.
 *
 * Forma canónica: EAN-8 o EAN-13. Un UPC-A (12) se guarda con un 0 adelante y un UPC-E (8) se
 * expande a UPC-A antes. Así un mismo producto tiene un solo código en la base.
 */

/** Dígito verificador GS1 de los dígitos de datos (sin el último) de un EAN-8, UPC-A o EAN-13. */
export function digitoVerificadorGtin(datos: string): number {
  let suma = 0;
  const digitos = datos.split("").reverse();
  for (let i = 0; i < digitos.length; i++) suma += Number(digitos[i]) * (i % 2 === 0 ? 3 : 1);
  return (10 - (suma % 10)) % 10;
}

function tieneDigitoCorrecto(codigo: string): boolean {
  return digitoVerificadorGtin(codigo.slice(0, -1)) === Number(codigo.at(-1));
}

/** UPC-E (8 dígitos: sistema, 6 de datos, verificador) → UPC-A (12 dígitos). */
function upcEaUpcA(upce: string): string {
  const sistema = upce[0]!;
  const d = upce.slice(1, 7);
  const ultimo = d[5]!;
  const verificador = upce[7]!;
  let cuerpo: string;
  if (ultimo === "0" || ultimo === "1" || ultimo === "2") cuerpo = `${d.slice(0, 2)}${ultimo}0000${d.slice(2, 5)}`;
  else if (ultimo === "3") cuerpo = `${d.slice(0, 3)}00000${d.slice(3, 5)}`;
  else if (ultimo === "4") cuerpo = `${d.slice(0, 4)}00000${d[4]}`;
  else cuerpo = `${d.slice(0, 5)}0000${ultimo}`;
  return `${sistema}${cuerpo}${verificador}`;
}

/**
 * Texto leído o escrito → código canónico, o `null` si no es un código válido. Acepta 8, 12 o 13
 * dígitos (ignora espacios y guiones) y exige el dígito verificador. Un código de 8 dígitos que
 * vale como EAN-8 se toma como EAN-8 (en Argentina son mucho más comunes que los UPC-E); si no,
 * se prueba como UPC-E que empieza con 0 o 1.
 */
export function normalizarCodigoBarras(texto: unknown): string | null {
  if (typeof texto !== "string") return null;
  const limpio = texto.replace(/[\s-]/g, "");
  if (!/^\d+$/.test(limpio)) return null;

  if (limpio.length === 13) return tieneDigitoCorrecto(limpio) ? limpio : null;
  if (limpio.length === 12) return tieneDigitoCorrecto(limpio) ? `0${limpio}` : null;
  if (limpio.length === 8) {
    if (tieneDigitoCorrecto(limpio)) return limpio;
    if (limpio[0] === "0" || limpio[0] === "1") {
      const upca = upcEaUpcA(limpio);
      if (tieneDigitoCorrecto(upca)) return `0${upca}`;
    }
  }
  return null;
}

/** ¿Ya es un código canónico (8 o 13 dígitos con verificador correcto)? */
export function esCodigoBarrasCanonico(codigo: string): boolean {
  return /^(\d{8}|\d{13})$/.test(codigo) && tieneDigitoCorrecto(codigo);
}
