import type { Cliente } from "./esquema.ts";

/** Cliente de desarrollo: "Cadena Norte" del seed (ficticia, regla dura 11). */
export const desarrolloNorte: Cliente = {
  id: "desarrollo-norte",
  nombreApp: "Cadena Norte (dev)",
  slugExpo: "cadena-norte-dev",
  scheme: "cadenanortedev",
  slugCadena: "cadena-norte",
  colorAcento: "#ff7a3d",
  colorFondo: "#0e0f11",
  provisorio: true,
  ios: { bundleIdentifier: "test.ejemplo.cadenanorte.dev" },
  android: { package: "test.ejemplo.cadenanorte.dev" },
};
