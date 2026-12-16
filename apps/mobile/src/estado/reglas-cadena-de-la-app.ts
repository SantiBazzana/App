// Reglas puras de la app de una cadena (C-51, design D6 y D7). Sin React, testeables solas.

/** Estado de la cadena según el servidor. */
export type EstadoDeCadena = "activo" | "suspendido" | "baja" | "borrada";
/** Cómo se comporta la app: la baja (C-54) es solo lectura, como la suspensión. */
export type EstadoServicio = Exclude<EstadoDeCadena, "baja">;
export type EstadoMembresia = "cargando" | "si" | "no";
/** Términos y privacidad vigentes aceptados en la cadena (C-06). */
export type EstadoLegal = "cargando" | "al-dia" | "pendiente";
export type PantallaRaiz = "cargando" | "servicio-finalizado" | "publica" | "sin-membresia" | "onboarding-legal" | "pestanas";

const COLOR_VALIDO = /^#[0-9a-f]{6}$/;

/** Color de acento: el de la plataforma si es válido; si no, el configurado en el build. */
export function colorDeLaApp(colorPlataforma: string | null, colorCliente: string): string {
  return colorPlataforma && COLOR_VALIDO.test(colorPlataforma) ? colorPlataforma : colorCliente;
}

export function servicioDeLaApp(estado: EstadoDeCadena | null): EstadoServicio | null {
  return estado === "baja" ? "suspendido" : estado;
}

/** Qué parte de la app se muestra según el servicio, la sesión y la membresía en la cadena. */
export function pantallaSegun({
  servicio,
  conSesion,
  membresia,
  legal,
}: {
  servicio: EstadoServicio | null;
  conSesion: boolean;
  membresia: EstadoMembresia;
  legal: EstadoLegal;
}): PantallaRaiz {
  if (servicio === null) return "cargando";
  if (servicio === "borrada") return "servicio-finalizado";
  if (!conSesion) return "publica";
  if (membresia === "cargando") return "cargando";
  if (membresia === "no") return "sin-membresia";
  if (legal === "cargando") return "cargando";
  // Con la cadena suspendida no se puede otorgar nada (solo lectura): no se traba a la persona en el onboarding.
  return legal === "pendiente" && servicio !== "suspendido" ? "onboarding-legal" : "pestanas";
}

/** Mínimo entre dos recargas de la cadena al volver a la app (C-37, design D8). */
export const RECARGA_MINIMA_MS = 60_000;

/**
 * Al volver a primer plano se recarga la cadena (color, nombre, sedes) para tomar los cambios del
 * panel sin cerrar sesión; como mucho una vez por minuto.
 */
export function recargarAlVolver(estadoApp: string, ultimaCarga: number, ahora: number): boolean {
  return estadoApp === "active" && ahora - ultimaCarga >= RECARGA_MINIMA_MS;
}
