import { desarrolloNorte } from "./desarrollo-norte.ts";
import { desarrolloSur } from "./desarrollo-sur.ts";
import { esquemaCliente, type Cliente } from "./esquema.ts";

export { esquemaCliente, type Cliente } from "./esquema.ts";

/** Un cliente por cadena. Para sumar uno: crear su archivo y agregarlo acá. */
export const CLIENTES: Readonly<Record<string, Cliente>> = {
  [desarrolloNorte.id]: desarrolloNorte,
  [desarrolloSur.id]: desarrolloSur,
};

export const CLIENTE_POR_DEFECTO = desarrolloNorte.id;

/** Devuelve el cliente validado; falla al compilar si APP_CLIENTE no existe o es inválido. */
export function clientePorId(id: string): Cliente {
  const cliente = CLIENTES[id];
  if (!cliente) {
    throw new Error(`APP_CLIENTE="${id}" no existe. Opciones: ${Object.keys(CLIENTES).join(", ")}.`);
  }
  return esquemaCliente.parse(cliente);
}
