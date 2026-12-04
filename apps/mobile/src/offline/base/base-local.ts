/**
 * Base local del teléfono (C-15, design D1). Una sola interfaz para tres motores: expo-sqlite en
 * iOS y Android, y sql.js en web (D2, en memoria) y en los tests (el mismo SQLite, sin mocks).
 *
 * Todas las operaciones pasan por una cola: una transacción nunca se mezcla con otra escritura,
 * y cuando la promesa termina el cambio ya está escrito (RN-EN-01).
 */

/** Valores que viajan a SQLite. Los booleanos se guardan como 0 y 1, y las fechas como texto ISO. */
export type Valor = string | number | null;
export type Fila = Record<string, Valor>;

/** Lo mínimo que tiene que dar un motor de SQLite. */
export interface Motor {
  /** Una sentencia con parámetros. */
  correr(sql: string, parametros: readonly Valor[]): Promise<void>;
  /** Una consulta con parámetros. */
  todas(sql: string, parametros: readonly Valor[]): Promise<Fila[]>;
  /** Varias sentencias sin parámetros (migraciones y pragmas). */
  script(sql: string): Promise<void>;
  cerrar(): Promise<void>;
}

export interface Consultas {
  ejecutar(sql: string, parametros?: readonly Valor[]): Promise<void>;
  consultar(sql: string, parametros?: readonly Valor[]): Promise<Fila[]>;
  primero(sql: string, parametros?: readonly Valor[]): Promise<Fila | null>;
  script(sql: string): Promise<void>;
}

export interface BaseLocal extends Consultas {
  /** Corre `fn` en una transacción: o se escribe todo, o nada. */
  transaccion<T>(fn: (tx: Consultas) => Promise<T>): Promise<T>;
  cerrar(): Promise<void>;
}

function consultasSobre(motor: Motor): Consultas {
  return {
    ejecutar: (sql, parametros = []) => motor.correr(sql, parametros),
    consultar: (sql, parametros = []) => motor.todas(sql, parametros),
    primero: async (sql, parametros = []) => (await motor.todas(sql, parametros))[0] ?? null,
    script: (sql) => motor.script(sql),
  };
}

export function crearBaseLocal(motor: Motor): BaseLocal {
  const directo = consultasSobre(motor);
  let cola: Promise<unknown> = Promise.resolve();

  /** Encola una tarea: corre cuando terminó la anterior, haya salido bien o mal. */
  const enCola = <T>(tarea: () => Promise<T>): Promise<T> => {
    const resultado = cola.then(tarea, tarea);
    cola = resultado.catch(() => undefined);
    return resultado;
  };

  return {
    ejecutar: (sql, parametros) => enCola(() => directo.ejecutar(sql, parametros)),
    consultar: (sql, parametros) => enCola(() => directo.consultar(sql, parametros)),
    primero: (sql, parametros) => enCola(() => directo.primero(sql, parametros)),
    script: (sql) => enCola(() => directo.script(sql)),
    transaccion: (fn) =>
      enCola(async () => {
        await motor.script("BEGIN IMMEDIATE");
        try {
          const resultado = await fn(directo);
          await motor.script("COMMIT");
          return resultado;
        } catch (error) {
          await motor.script("ROLLBACK");
          throw error;
        }
      }),
    cerrar: () => enCola(() => motor.cerrar()),
  };
}

// ---------------------------------------------------------------------------
// Lectura tipada de filas (sin `any`: cada columna se valida al leerla)
// ---------------------------------------------------------------------------

export function texto(fila: Fila, columna: string): string {
  const v = fila[columna];
  if (typeof v !== "string") throw new Error(`Columna ${columna}: se esperaba texto.`);
  return v;
}

export function textoONulo(fila: Fila, columna: string): string | null {
  const v = fila[columna];
  if (v == null) return null;
  if (typeof v !== "string") throw new Error(`Columna ${columna}: se esperaba texto.`);
  return v;
}

export function numero(fila: Fila, columna: string): number {
  const v = fila[columna];
  if (typeof v !== "number") throw new Error(`Columna ${columna}: se esperaba un número.`);
  return v;
}

export function numeroONulo(fila: Fila, columna: string): number | null {
  const v = fila[columna];
  if (v == null) return null;
  if (typeof v !== "number") throw new Error(`Columna ${columna}: se esperaba un número.`);
  return v;
}

export const booleano = (fila: Fila, columna: string): boolean => numero(fila, columna) === 1;
export const aEntero = (b: boolean): number => (b ? 1 : 0);
