import Constants from "expo-constants";
import { esquemaCliente, type Cliente } from "../../clientes/esquema.ts";

/**
 * Cliente de este build (C-51, D5): sale de `extra.cliente`, que arma `app.config.ts` con APP_CLIENTE.
 * Importa solo el esquema, nunca la lista de clientes: el bundle de una cadena no debe llevar
 * datos de las otras (DD-13). En los tests, `jest.setup.ts` inyecta el cliente de desarrollo.
 */
function leerCliente(): Cliente {
  const crudo: unknown = Constants.expoConfig?.extra?.cliente;
  if (crudo === undefined) {
    throw new Error("Falta la configuración del cliente (extra.cliente). Revisá APP_CLIENTE en el build.");
  }
  return esquemaCliente.parse(crudo);
}

export const cliente: Cliente = leerCliente();
