/**
 * Identificador del teléfono (C-15, D4): un UUID que se crea una vez y sobrevive a cerrar sesión.
 * Identifica al dispositivo, no al socio, y viaja como `dispositivoId` en cada entrenamiento.
 */
export const CLAVE_DISPOSITIVO = "app.dispositivo_id";

export interface Almacen {
  getItem(clave: string): Promise<string | null>;
  setItem(clave: string, valor: string): Promise<void>;
}

export async function obtenerDispositivo(almacen: Almacen, nuevoId: () => string): Promise<string> {
  const guardado = await almacen.getItem(CLAVE_DISPOSITIVO);
  if (guardado) return guardado;
  const id = nuevoId();
  await almacen.setItem(CLAVE_DISPOSITIVO, id);
  return id;
}
