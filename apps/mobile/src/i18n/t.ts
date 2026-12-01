import { textos } from "./es-AR";

// Claves "a.b.c" válidas solo si apuntan a un texto: una clave inexistente no compila (design D6).
type Hojas<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : Hojas<T[K], `${P}${K}.`>;
}[keyof T & string];

export type ClaveTexto = Hojas<typeof textos>;

/** Devuelve el texto es-AR de una clave, reemplazando `{variables}`. */
export function t(clave: ClaveTexto, variables?: Record<string, string | number>): string {
  let valor: unknown = textos;
  for (const parte of clave.split(".")) {
    valor = (valor as Record<string, unknown>)[parte];
  }
  let texto = String(valor);
  if (variables) {
    for (const [nombre, reemplazo] of Object.entries(variables)) {
      texto = texto.replaceAll(`{${nombre}}`, String(reemplazo));
    }
  }
  return texto;
}
