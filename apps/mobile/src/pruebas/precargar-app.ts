import { getMockContext } from "expo-router/testing-library";

// Las pruebas que montan la app entera con `renderRouter("./src/app")` dejan que expo-router
// cargue cada pantalla (y todo lo que importa) recién cuando la navega. Ese `require` en frío
// pasaba dentro del primer test de cada archivo, y del primero que abría otra pestaña: con
// la suite completa en paralelo superaba los 5 s del test y arrastraba al resto del archivo.
// Precargarlas en un `beforeAll` deja ese costo fijo fuera del tiempo de cada test, que
// sigue midiendo solo lo que hace la pantalla.

/** Tiempo para cargar todas las pantallas una vez por archivo, aun con la máquina ocupada. */
export const TIEMPO_PRECARGA_MS = 120_000;

/** Carga en el registro de módulos de Jest cada ruta de `src/app`, la misma que usa el router. */
export function precargarApp(): void {
  const contexto = getMockContext("./src/app");
  for (const ruta of contexto.keys()) contexto(ruta);
}
