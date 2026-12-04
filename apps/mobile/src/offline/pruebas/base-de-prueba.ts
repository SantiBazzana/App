import { crearBaseLocal, type BaseLocal } from "../base/base-local";
import { migrar } from "../base/migraciones";
import { abrirMotorSqlJs, type MotorSqlJs } from "../base/motor-sqljs";

/** Base local de prueba: el mismo SQLite (sql.js) en memoria, con las migraciones corridas (D13). */
export interface BaseDePrueba {
  base: BaseLocal;
  motor: MotorSqlJs;
}

export async function baseDePrueba(datos?: Uint8Array, { migrada = true } = {}): Promise<BaseDePrueba> {
  const motor = await abrirMotorSqlJs(datos);
  const base = crearBaseLocal(motor);
  if (migrada) await migrar(base);
  return { base, motor };
}

/** Simula que el sistema cerró la app: copia el archivo, cierra la base y abre otra sobre la copia. */
export async function reabrir(actual: BaseDePrueba): Promise<BaseDePrueba> {
  const bytes = actual.motor.exportar();
  await actual.base.cerrar();
  return baseDePrueba(bytes);
}
