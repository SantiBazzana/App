import type { ArchivosFoto } from "./foto";

/** Web (D2): sin carpeta propia; se usa la URI que da el selector mientras la pestaña está abierta. */
export const archivosDelTelefono: ArchivosFoto = {
  guardar: async (origen) => origen,
  borrar: async () => undefined,
};
