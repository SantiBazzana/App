import type { EntrenamientoParaProgreso } from "@app/shared";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  combinarEntrenamientos,
  combinarSesiones,
  traerEntrenamientos,
  traerInfoEjercicios,
  traerRecords,
  traerSesionesDeEjercicio,
  type MusculosDeEjercicio,
  type RecordConFecha,
} from "@/lib/progreso";
import { entrenamientosLocales, seriesLocalesDeEjercicio, type EntrenamientosLocales, type SesionLocalDeEjercicio } from "@/offline/progreso-local";
import { hayRed } from "@/offline/red";
import { useContextoEjercicios } from "./ejercicios";
import { CLAVE_OFFLINE, useCatalogoSinConexion, useOffline } from "./offline";

/**
 * Datos del progreso (C-18, design D3). Con conexión: servidor + lo del teléfono que todavía no
 * llegó, sin duplicar. Sin conexión o con error: solo lo del teléfono, y la pantalla lo avisa.
 * Lo local cuelga de la clave "offline", así se refresca cuando termina o se sincroniza un entreno.
 */

export type OrigenProgreso = "cargando" | "servidor" | "sin_conexion" | "error";

class SinConexion extends Error {
  constructor() {
    super("SIN_CONEXION");
    this.name = "SinConexion";
  }
}

/** Corre la lectura del servidor; si falla sin red, lo informa como "sin conexión". */
async function delServidor<T>(leer: () => Promise<T>): Promise<T> {
  try {
    return await leer();
  } catch (e) {
    if (!(await hayRed())) throw new SinConexion();
    throw e;
  }
}

function origenDe(q: { isPending: boolean; data: unknown; error: unknown }): OrigenProgreso {
  if (q.data !== undefined) return "servidor";
  if (q.error instanceof SinConexion) return "sin_conexion";
  if (q.error) return "error";
  return q.isPending ? "cargando" : "servidor";
}

const SIN_LOCALES: EntrenamientosLocales = { entrenamientos: [], borrados: [] };

function useLocales() {
  const o = useOffline();
  return useQuery({
    queryKey: [CLAVE_OFFLINE, o?.ctx.usuarioId ?? null, o?.ctx.gimnasioId ?? null, "progreso"],
    queryFn: () => o!.ctx.base.transaccion((tx) => entrenamientosLocales(tx, o!.ctx)),
    // C-26: lee la base del teléfono; no depende de la red.
    networkMode: "always",
    enabled: !!o,
  });
}

export interface Progreso {
  entrenamientos: EntrenamientoParaProgreso[];
  origen: OrigenProgreso;
  reintentar(): void;
}

export function useProgreso(): Progreso {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const locales = useLocales();
  const servidor = useQuery({
    queryKey: ["progreso", gimnasioId, usuarioId, "entrenamientos"],
    queryFn: () => delServidor(() => traerEntrenamientos(gimnasioId!)),
    enabled: !!gimnasioId && !!usuarioId,
    retry: false,
  });
  const entrenamientos = useMemo(
    () => combinarEntrenamientos(servidor.data ?? null, locales.data ?? SIN_LOCALES),
    [servidor.data, locales.data],
  );
  const origen = locales.isPending && servidor.isPending ? "cargando" : origenDe(servidor);
  return { entrenamientos, origen, reintentar: () => void servidor.refetch() };
}

/** Nombre, foto y músculos de los ejercicios: del servidor y, si no hay, de lo guardado en el teléfono. */
export function useInfoEjercicios(ids: readonly string[]): Map<string, MusculosDeEjercicio> {
  const catalogo = useCatalogoSinConexion();
  const clave = useMemo(() => [...new Set(ids)].sort(), [ids]);
  const servidor = useQuery({
    queryKey: ["progreso", "ejercicios", clave],
    queryFn: () => traerInfoEjercicios(clave),
    enabled: clave.length > 0,
    retry: false,
  });
  return useMemo(() => {
    const mapa = new Map<string, MusculosDeEjercicio>();
    for (const e of catalogo.data?.ejercicios ?? []) mapa.set(e.id, e);
    for (const [id, e] of servidor.data ?? []) mapa.set(id, e);
    return mapa;
  }, [catalogo.data, servidor.data]);
}

export interface ProgresoDeEjercicio {
  sesiones: SesionLocalDeEjercicio[];
  records: RecordConFecha[];
  origen: OrigenProgreso;
  cargando: boolean;
  reintentar(): void;
}

export function useProgresoDeEjercicio(ejercicioId: string | undefined): ProgresoDeEjercicio {
  const o = useOffline();
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const locales = useLocales();
  const sesionesLocales = useQuery({
    queryKey: [CLAVE_OFFLINE, o?.ctx.usuarioId ?? null, o?.ctx.gimnasioId ?? null, "progreso-ejercicio", ejercicioId],
    queryFn: () => o!.ctx.base.transaccion((tx) => seriesLocalesDeEjercicio(tx, o!.ctx, ejercicioId!)),
    networkMode: "always",
    enabled: !!o && !!ejercicioId,
  });
  const habilitado = !!gimnasioId && !!usuarioId && !!ejercicioId;
  const servidor = useQuery({
    queryKey: ["progreso", gimnasioId, usuarioId, "ejercicio", ejercicioId],
    queryFn: () => delServidor(() => traerSesionesDeEjercicio(gimnasioId!, ejercicioId!)),
    enabled: habilitado,
    retry: false,
  });
  const records = useQuery({
    queryKey: ["progreso", gimnasioId, usuarioId, "records", ejercicioId],
    queryFn: () => delServidor(() => traerRecords(gimnasioId!, usuarioId!, ejercicioId!)),
    enabled: habilitado,
    retry: false,
  });
  const sesiones = useMemo(() => {
    const l = locales.data ?? SIN_LOCALES;
    const pendientes = new Set(l.entrenamientos.filter((e) => e.estado !== "sincronizado").map((e) => e.id));
    return combinarSesiones(servidor.data ?? null, sesionesLocales.data ?? [], pendientes, new Set(l.borrados));
  }, [servidor.data, sesionesLocales.data, locales.data]);
  return {
    sesiones,
    records: records.data ?? [],
    origen: origenDe(servidor),
    cargando: sesionesLocales.isPending && servidor.isPending,
    reintentar: () => {
      void servidor.refetch();
      void records.refetch();
    },
  };
}
