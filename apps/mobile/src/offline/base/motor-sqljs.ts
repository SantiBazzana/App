import initSqlJs from "sql.js/dist/sql-wasm-inline.js";
import type { Database, SqlValue } from "sql.js";
import type { Fila, Motor, Valor } from "./base-local";

/**
 * Motor sobre sql.js (SQLite compilado a JavaScript): lo usan la web (D2, en memoria) y los tests
 * (D13). Se usa la versión con el wasm embebido en el mismo archivo: no hay que servir un .wasm aparte.
 */
export interface MotorSqlJs extends Motor {
  /** Copia de la base en bytes, para simular un cierre de la app en los tests. */
  exportar(): Uint8Array;
}

let cargado: ReturnType<typeof initSqlJs> | null = null;

const aValor = (v: SqlValue): Valor => {
  if (v instanceof Uint8Array) throw new Error("La base local no guarda datos binarios.");
  return v;
};

export async function abrirMotorSqlJs(datos?: Uint8Array): Promise<MotorSqlJs> {
  cargado ??= initSqlJs();
  const SQL = await cargado;
  const db: Database = new SQL.Database(datos ?? null);
  db.exec("PRAGMA foreign_keys = ON;");

  return {
    async correr(sql, parametros) {
      db.run(sql, [...parametros]);
    },
    async todas(sql, parametros) {
      const sentencia = db.prepare(sql);
      try {
        sentencia.bind([...parametros]);
        const filas: Fila[] = [];
        while (sentencia.step()) {
          const crudo = sentencia.getAsObject();
          const fila: Fila = {};
          for (const [columna, valor] of Object.entries(crudo)) fila[columna] = aValor(valor);
          filas.push(fila);
        }
        return filas;
      } finally {
        sentencia.free();
      }
    },
    async script(sql) {
      db.exec(sql);
    },
    async cerrar() {
      db.close();
    },
    exportar: () => db.export(),
  };
}
