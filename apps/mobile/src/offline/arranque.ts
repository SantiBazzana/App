import { cargarAnteriorDesdeServidor } from "./cache-anterior";
import type { Contexto } from "./contexto";
import { procesarFotos } from "./foto";
import { limpiarViejos, refrescarCatalogo, type FuenteDeRutinas } from "./mantenimiento";
import { crearDisparador, type Disparador, type FuentesDeEventos } from "./red";
import { procesarCola, type ResultadoProceso, type Servidor } from "./sincronizador";

/**
 * Arranque de la capa offline para el socio y la cadena activos (C-15, D1 y D9). Al arrancar:
 * limpia lo viejo, y con red trae "Anterior" y las rutinas. Después deja corriendo el sincronizador
 * (fotos primero, para que la ruta viaje antes, y la cola) con sus disparadores.
 */
export interface DependenciasOffline {
  servidor: Servidor;
  fuentes: FuentesDeEventos;
  hayRed: () => Promise<boolean>;
  rutinas: FuenteDeRutinas;
  programar?: (fn: () => void, ms: number) => unknown;
  cancelar?: (timer: unknown) => void;
}

export interface OfflineActivo {
  disparador: Disparador;
  /** Termina cuando acabó la carga inicial (anterior, rutinas y limpieza). */
  listo: Promise<void>;
  detener(): void;
}

const menor = (a: string | null, b: string | null) => (a && b ? (a < b ? a : b) : (a ?? b));

export function arrancarOffline(ctx: Contexto, deps: DependenciasOffline, alCambiar: () => void): OfflineActivo {
  let activo = true;
  const opciones = { servidor: deps.servidor, hayRed: deps.hayRed };

  const correr = async (): Promise<ResultadoProceso> => {
    const fotos = await procesarFotos(ctx, opciones);
    const cola = await procesarCola(ctx, opciones);
    if (activo) alCambiar();
    return { enviados: fotos.enviados + cola.enviados, proximoIntento: menor(fotos.proximoIntento, cola.proximoIntento) };
  };

  const disparador = crearDisparador({
    correr,
    fuentes: deps.fuentes,
    ahora: ctx.ahora,
    ...(deps.programar ? { programar: deps.programar } : {}),
    ...(deps.cancelar ? { cancelar: deps.cancelar } : {}),
  });

  const listo = (async () => {
    await limpiarViejos(ctx.base, ctx.ahora()).catch(() => 0);
    if (await deps.hayRed()) {
      await Promise.allSettled([cargarAnteriorDesdeServidor(ctx, deps.servidor), refrescarCatalogo(ctx, deps.rutinas)]);
    }
    if (activo) alCambiar();
  })();

  disparador.iniciar();
  return {
    disparador,
    listo,
    detener() {
      activo = false;
      disparador.detener();
    },
  };
}
