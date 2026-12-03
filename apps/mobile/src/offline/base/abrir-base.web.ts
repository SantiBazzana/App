import { crearBaseLocal, type BaseLocal } from "./base-local";
import { abrirMotorSqlJs } from "./motor-sqljs";

/**
 * Web (D2, opción A): sql.js en memoria. La sesión funciona mientras la pestaña está abierta y se
 * pierde al recargar. La web es solo para desarrollo y demos: no promete offline.
 */
export async function abrirBase(): Promise<BaseLocal> {
  return crearBaseLocal(await abrirMotorSqlJs());
}
