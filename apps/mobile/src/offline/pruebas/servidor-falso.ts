import type { EntrenamientoSync } from "@app/shared";
import type { Servidor } from "../sincronizador";

/**
 * Servidor falso con la regla de versiones de `sync_entrenamiento` (C-14 D4): no existe → se crea;
 * versión mayor → gana el pedido; misma versión → no cambia nada; versión menor → solo suma las
 * series nuevas no borradas. Permite simular fallos de red y errores de la base (D13).
 */
type Fallo = { code?: string; message: string };

export interface ServidorFalso extends Servidor {
  guardados: Map<string, EntrenamientoSync>;
  llamadas: EntrenamientoSync[];
  /** Los próximos pedidos fallan con estos errores, en orden. */
  fallarCon(...fallos: Fallo[]): void;
  /** El próximo pedido se guarda, pero la respuesta no llega (se corta la red). */
  perderRespuesta(): void;
  /** Simula una edición desde otro dispositivo. */
  editarDesdeOtroDispositivo(id: string, cambio: (e: EntrenamientoSync) => EntrenamientoSync): void;
  /** Récords nuevos que va a informar el servidor para un entrenamiento. */
  records: Map<string, { ejercicioId: string; tipoRecord: string; valor: number; serieId: string }[]>;
  /** Logros nuevos que va a informar el servidor para un entrenamiento (C-41). */
  logros: Map<string, string[]>;
  /** Subidas de fotos recibidas. */
  fotos: Map<string, string>;
  fallarFotos(n: number): void;
  /** Filas que va a devolver `ultimasSeries` la próxima vez. */
  ultimas: unknown[];
}

export const SIN_RED: Fallo = { message: "TypeError: Network request failed" };

/** Las fechas como las devuelve Postgres en JSON. */
const comoPostgres = (iso: string | null) => (iso ? iso.replace(".000Z", "+00:00") : null);

export function servidorFalso(): ServidorFalso {
  const guardados = new Map<string, EntrenamientoSync>();
  const llamadas: EntrenamientoSync[] = [];
  const fallos: Fallo[] = [];
  const records = new Map<string, { ejercicioId: string; tipoRecord: string; valor: number; serieId: string }[]>();
  const logros = new Map<string, string[]>();
  const fotos = new Map<string, string>();
  const ultimas: unknown[] = [];
  let perder = false;
  let fallosDeFoto = 0;

  const respuesta = (e: EntrenamientoSync, aplicado: boolean) => ({
    ...e,
    inicio: comoPostgres(e.inicio),
    fin: comoPostgres(e.fin),
    duracionS: null,
    volumenKg: 0,
    seriesTotal: 0,
    ejercicios: e.ejercicios.map(({ tipoEjercicio: _tipo, ...ej }) => ({
      ...ej,
      series: ej.series.map((s) => ({ ...s, completadaEn: comoPostgres(s.completadaEn) })),
    })),
    recordsNuevos: records.get(e.id) ?? [],
    logrosNuevos: logros.get(e.id) ?? [],
    aplicado,
  });

  return {
    guardados,
    llamadas,
    records,
    logros,
    fotos,
    ultimas,
    fallarCon: (...f) => void fallos.push(...f),
    perderRespuesta: () => {
      perder = true;
    },
    fallarFotos: (n) => {
      fallosDeFoto = n;
    },
    editarDesdeOtroDispositivo(id, cambio) {
      const actual = guardados.get(id);
      if (!actual) throw new Error("No existe en el servidor");
      guardados.set(id, cambio(actual));
    },
    async sincronizar(pedido) {
      llamadas.push(pedido);
      const fallo = fallos.shift();
      if (fallo) throw fallo;
      const actual = guardados.get(pedido.id);
      let aplicado = true;
      if (!actual || pedido.version > actual.version) {
        guardados.set(pedido.id, structuredClone(pedido));
      } else if (pedido.version === actual.version) {
        aplicado = false;
      } else {
        const ids = new Set(actual.ejercicios.flatMap((e) => e.series.map((s) => s.id)));
        const fusion = structuredClone(actual);
        for (const ej of pedido.ejercicios) {
          const destino = fusion.ejercicios.find((x) => x.id === ej.id);
          for (const s of ej.series) if (!s.borrada && !ids.has(s.id)) destino?.series.push(s);
        }
        guardados.set(pedido.id, fusion);
      }
      if (perder) {
        perder = false;
        throw SIN_RED;
      }
      return respuesta(guardados.get(pedido.id)!, aplicado);
    },
    async ultimasSeries() {
      return ultimas.splice(0);
    },
    async subirFoto(ruta, archivoLocal) {
      if (fallosDeFoto > 0) {
        fallosDeFoto--;
        throw SIN_RED;
      }
      fotos.set(ruta, archivoLocal);
    },
  };
}
