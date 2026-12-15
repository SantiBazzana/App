/** Resultado de las acciones del profesional (C-33), para `useActionState`. */
export type EstadoDeAccion =
  { resultado: null } | { resultado: "OK" } | { resultado: "ERROR"; codigo: string };
