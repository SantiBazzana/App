import { crearDisparador, type FuentesDeEventos } from "./red";
import type { ResultadoProceso } from "./sincronizador";

function fuentesFalsas() {
  let alCambiarRed: ((hay: boolean) => void) | null = null;
  let alVolver: (() => void) | null = null;
  const fuentes: FuentesDeEventos = {
    escucharRed: (cb) => {
      alCambiarRed = cb;
      return () => {
        alCambiarRed = null;
      };
    },
    escucharPrimerPlano: (cb) => {
      alVolver = cb;
      return () => {
        alVolver = null;
      };
    },
  };
  return { fuentes, cambiarRed: (hay: boolean) => alCambiarRed?.(hay), volver: () => alVolver?.(), escuchando: () => alCambiarRed !== null };
}

const esperarTareas = () => new Promise((r) => setImmediate(r));

describe("Disparadores de la sincronización (D9)", () => {
  const AHORA = Date.parse("2026-12-03T18:00:00.000Z");

  function preparar(resultados: ResultadoProceso[] = []) {
    const f = fuentesFalsas();
    const correr = jest.fn(async (): Promise<ResultadoProceso> => resultados.shift() ?? { enviados: 0, proximoIntento: null });
    const timers: { ms: number; fn: () => void }[] = [];
    const disparador = crearDisparador({
      correr,
      fuentes: f.fuentes,
      ahora: () => new Date(AHORA),
      programar: (fn, ms) => {
        timers.push({ ms, fn });
        return timers.length;
      },
      cancelar: () => undefined,
    });
    return { ...f, correr, timers, disparador };
  }

  it("corre al arrancar, al volver la conexión y al volver a primer plano", async () => {
    const p = preparar();
    p.disparador.iniciar();
    await esperarTareas();
    p.cambiarRed(false);
    p.cambiarRed(true);
    await esperarTareas();
    p.volver();
    await esperarTareas();
    expect(p.correr).toHaveBeenCalledTimes(3);
  });

  it("programa la próxima vuelta para cuando vence el reintento", async () => {
    const p = preparar([{ enviados: 0, proximoIntento: new Date(AHORA + 20_000).toISOString() }]);
    p.disparador.iniciar();
    await esperarTareas();
    expect(p.timers.map((t) => t.ms)).toEqual([20_000]);
    p.timers[0]!.fn();
    await esperarTareas();
    expect(p.correr).toHaveBeenCalledTimes(2);
  });

  it("pedir a mano (al terminar un entreno) también corre", async () => {
    const p = preparar();
    p.disparador.iniciar();
    p.disparador.pedir();
    await esperarTareas();
    expect(p.correr).toHaveBeenCalledTimes(2);
  });

  it("detener deja de escuchar y no corre más", async () => {
    const p = preparar();
    p.disparador.iniciar();
    await esperarTareas();
    p.disparador.detener();
    expect(p.escuchando()).toBe(false);
    p.disparador.pedir();
    await esperarTareas();
    expect(p.correr).toHaveBeenCalledTimes(1);
  });

  it("un error al correr no rompe los disparadores", async () => {
    const p = preparar();
    p.correr.mockRejectedValueOnce(new Error("se cayó"));
    p.disparador.iniciar();
    await esperarTareas();
    p.volver();
    await esperarTareas();
    expect(p.correr).toHaveBeenCalledTimes(2);
  });
});
