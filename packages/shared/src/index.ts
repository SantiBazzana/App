// Punto de entrada de @app/shared: tipos, esquemas y lógica de dominio compartida.
// Los cálculos de dominio llegan en C-03 (regla dura 6).

export const NOMBRE_PAQUETE = "@app/shared";

// Tipos generados desde el esquema local con `pnpm db:types` (no editar a mano).
export type { Database, Json } from "./database.types";
