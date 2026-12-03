import { abrirBase } from "./abrir-base";
import type { BaseLocal } from "./base-local";
import { migrar } from "./migraciones";

let promesa: Promise<BaseLocal> | null = null;

/** La base local de la app: se abre y se migra una sola vez por proceso (D1, D3). */
export function baseDeLaApp(): Promise<BaseLocal> {
  promesa ??= abrirBase().then(async (base) => {
    await migrar(base);
    return base;
  });
  promesa.catch(() => {
    promesa = null; // un fallo al abrir se reintenta en la próxima llamada
  });
  return promesa;
}
