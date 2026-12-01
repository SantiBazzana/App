// Reglas puras de la app de una cadena (C-51, design D6 y D7). Sin React, testeables solas.

export type EstadoServicio = "activo" | "suspendido" | "baja";
export type EstadoMembresia = "cargando" | "si" | "no";
export type PantallaRaiz = "cargando" | "servicio-finalizado" | "publica" | "sin-membresia" | "pestanas";

const COLOR_VALIDO = /^#[0-9a-f]{6}$/;

/** Color de acento: el de la plataforma si es válido; si no, el configurado en el build. */
export function colorDeLaApp(colorPlataforma: string | null, colorCliente: string): string {
  return colorPlataforma && COLOR_VALIDO.test(colorPlataforma) ? colorPlataforma : colorCliente;
}

/** Qué parte de la app se muestra según el servicio, la sesión y la membresía en la cadena. */
export function pantallaSegun({
  servicio,
  conSesion,
  membresia,
}: {
  servicio: EstadoServicio | null;
  conSesion: boolean;
  membresia: EstadoMembresia;
}): PantallaRaiz {
  if (servicio === null) return "cargando";
  if (servicio === "baja") return "servicio-finalizado";
  if (!conSesion) return "publica";
  if (membresia === "cargando") return "cargando";
  return membresia === "si" ? "pestanas" : "sin-membresia";
}
