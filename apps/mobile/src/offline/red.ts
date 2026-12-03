import { addNetworkStateListener, getNetworkStateAsync, type NetworkState } from "expo-network";
import { AppState } from "react-native";
import type { ResultadoProceso } from "./sincronizador";

/**
 * Cuándo corre el sincronizador (C-15, D9): al arrancar, al volver la conexión, al volver la app a
 * primer plano, cuando se pide (al terminar o editar un entreno) y cuando vence el próximo reintento.
 */

export interface FuentesDeEventos {
  escucharRed(cb: (hayRed: boolean) => void): () => void;
  escucharPrimerPlano(cb: () => void): () => void;
}

const conectado = (e: NetworkState) => e.isConnected === true && e.isInternetReachable !== false;

/** Si hay red según el sistema. "Conectado" no garantiza llegar al servidor: eso lo resuelven los reintentos. */
export async function hayRed(): Promise<boolean> {
  try {
    return conectado(await getNetworkStateAsync());
  } catch {
    return true; // sin información, se intenta: un fallo de red cuenta como transitorio
  }
}

export const fuentesDelSistema: FuentesDeEventos = {
  escucharRed(cb) {
    const s = addNetworkStateListener((e) => cb(conectado(e)));
    return () => s.remove();
  },
  escucharPrimerPlano(cb) {
    const s = AppState.addEventListener("change", (estado) => {
      if (estado === "active") cb();
    });
    return () => s.remove();
  },
};

export interface Disparador {
  iniciar(): void;
  pedir(): void;
  detener(): void;
}

export function crearDisparador({
  correr,
  fuentes,
  ahora = () => new Date(),
  programar = (fn, ms) => setTimeout(fn, ms),
  cancelar = (t) => clearTimeout(t as ReturnType<typeof setTimeout>),
}: {
  correr: () => Promise<ResultadoProceso>;
  fuentes: FuentesDeEventos;
  ahora?: () => Date;
  programar?: (fn: () => void, ms: number) => unknown;
  cancelar?: (timer: unknown) => void;
}): Disparador {
  let activo = false;
  let timer: unknown = null;
  let quitar: (() => void)[] = [];
  let habiaRed = true;

  const limpiarTimer = () => {
    if (timer !== null) cancelar(timer);
    timer = null;
  };

  const pedir = () => {
    if (!activo) return;
    correr()
      .then((r) => {
        if (!activo) return;
        limpiarTimer();
        if (r.proximoIntento) timer = programar(pedir, Math.max(0, Date.parse(r.proximoIntento) - ahora().getTime()));
      })
      .catch(() => undefined); // un error no corta los disparadores; el próximo evento vuelve a intentar
  };

  return {
    iniciar() {
      if (activo) return;
      activo = true;
      quitar = [
        fuentes.escucharRed((hay) => {
          if (hay && !habiaRed) pedir();
          habiaRed = hay;
        }),
        fuentes.escucharPrimerPlano(pedir),
      ];
      pedir();
    },
    pedir,
    detener() {
      activo = false;
      limpiarTimer();
      for (const q of quitar) q();
      quitar = [];
    },
  };
}
