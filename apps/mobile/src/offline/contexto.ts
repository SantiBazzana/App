import type { BaseLocal } from "./base/base-local";

/**
 * Lo que necesita cada operación de la capa offline (C-15, D1): la base, el socio y la cadena activos
 * (D8), el teléfono (D4), el reloj y el generador de UUID. Se pasa explícito para poder probarlo.
 */
export interface Contexto {
  base: BaseLocal;
  usuarioId: string;
  gimnasioId: string;
  dispositivoId: string;
  ahora: () => Date;
  nuevoId: () => string;
}

export const CODIGOS_OFFLINE = [
  "SESION_EN_CURSO",
  "NO_ENCONTRADO",
  "NO_EDITABLE",
  "DATOS_INVALIDOS",
  "LIMITE",
] as const;
export type CodigoOffline = (typeof CODIGOS_OFFLINE)[number];

export class ErrorOffline extends Error {
  constructor(readonly codigo: CodigoOffline) {
    super(codigo);
    this.name = "ErrorOffline";
  }
}

export const isoAhora = (ctx: Pick<Contexto, "ahora">): string => ctx.ahora().toISOString();
