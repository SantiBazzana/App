import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

// SecureStore (Keychain/Keystore) admite valores chicos (~2 KB en iOS) y la sesión de Supabase
// puede superarlo: se guarda en trozos. En web (solo desarrollo) se usa localStorage (design D5).
const TAMANIO_TROZO = 1800;

async function obtener(clave: string): Promise<string | null> {
  const cantidad = await SecureStore.getItemAsync(`${clave}.n`);
  if (cantidad == null) return null;
  const partes: string[] = [];
  for (let i = 0; i < Number(cantidad); i += 1) {
    const parte = await SecureStore.getItemAsync(`${clave}.${i}`);
    if (parte == null) return null;
    partes.push(parte);
  }
  return partes.join("");
}

async function borrar(clave: string): Promise<void> {
  const cantidad = Number((await SecureStore.getItemAsync(`${clave}.n`)) ?? 0);
  for (let i = 0; i < cantidad; i += 1) await SecureStore.deleteItemAsync(`${clave}.${i}`);
  await SecureStore.deleteItemAsync(`${clave}.n`);
}

async function guardar(clave: string, valor: string): Promise<void> {
  await borrar(clave);
  const cantidad = Math.ceil(valor.length / TAMANIO_TROZO);
  for (let i = 0; i < cantidad; i += 1) {
    await SecureStore.setItemAsync(`${clave}.${i}`, valor.slice(i * TAMANIO_TROZO, (i + 1) * TAMANIO_TROZO));
  }
  await SecureStore.setItemAsync(`${clave}.n`, String(cantidad));
}

export const almacenamientoSeguro = {
  getItem: (clave: string) =>
    Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.getItem(clave) ?? null) : obtener(clave),
  setItem: (clave: string, valor: string) =>
    Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.setItem(clave, valor)) : guardar(clave, valor),
  removeItem: (clave: string) =>
    Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.removeItem(clave)) : borrar(clave),
};
