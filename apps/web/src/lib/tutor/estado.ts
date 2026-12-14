/** Lo que devuelven las acciones públicas del tutor a sus formularios. */
export interface EstadoRespuesta {
  resultado: "AUTORIZADO" | "RECHAZADO" | "ENLACE_INVALIDO" | "FALTA_DECLARACION" | "DATOS_INVALIDOS" | "ERROR" | null;
  mailEnviado?: boolean;
  urlRevocar?: string | null;
  /** Lo escrito, para no perderlo si hay que corregir. */
  nombre?: string;
  vinculo?: string;
}

export interface EstadoRevocacion {
  resultado: "REVOCADA" | "ENLACE_INVALIDO" | "ERROR" | null;
}
