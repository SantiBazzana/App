import { openDatabaseAsync, type SQLiteBindValue } from "expo-sqlite";
import { crearBaseLocal, type BaseLocal, type Fila } from "./base-local";

/** Nombre del archivo de la base local en el teléfono. */
export const ARCHIVO_BASE = "entrenamientos.db";

/** iOS y Android: expo-sqlite con WAL y claves foráneas (D1). La web usa `abrir-base.web.ts`. */
export async function abrirBase(): Promise<BaseLocal> {
  const db = await openDatabaseAsync(ARCHIVO_BASE);
  await db.execAsync("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  return crearBaseLocal({
    async correr(sql, parametros) {
      await db.runAsync(sql, parametros as SQLiteBindValue[]);
    },
    todas: (sql, parametros) => db.getAllAsync<Fila>(sql, parametros as SQLiteBindValue[]),
    script: (sql) => db.execAsync(sql),
    cerrar: () => db.closeAsync(),
  });
}
