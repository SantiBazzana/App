import type { Cliente } from "./esquema.ts";

/** Cliente de desarrollo: "Cadena Sur" del seed (ficticia, regla dura 11). */
export const desarrolloSur: Cliente = {
  id: "desarrollo-sur",
  nombreApp: "Cadena Sur (dev)",
  slugExpo: "cadena-sur-dev",
  scheme: "cadenasurdev",
  slugCadena: "cadena-sur",
  colorAcento: "#4cc3ff",
  colorFondo: "#0e0f11",
  provisorio: true,
  ios: { bundleIdentifier: "test.ejemplo.cadenasur.dev" },
  android: { package: "test.ejemplo.cadenasur.dev" },
};
