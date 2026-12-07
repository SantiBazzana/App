import { metaDelDia, type FechaISO } from "@app/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { hoyIso } from "@/lib/fecha";
import {
  configuracionVigente,
  guardarMetas,
  huboEntrenoEl,
  traerMetas,
  traerPerfilParaMetas,
  type ConfiguracionMetas,
  type MetaDeLaApp,
  type PerfilParaMetas,
} from "@/lib/metas";
import { entrenamientosLocales } from "@/offline/progreso-local";
import { useContextoEjercicios } from "./ejercicios";
import { CLAVE_OFFLINE, useOffline } from "./offline";

/** Datos de las metas nutricionales (C-22, design D8). Guardar necesita conexión; leer usa la caché. */

const claveMetas = (gimnasioId: string | null, usuarioId: string | null) => ["metas", gimnasioId, usuarioId] as const;
const clavePerfil = (gimnasioId: string | null, usuarioId: string | null) => ["perfil-metas", gimnasioId, usuarioId] as const;

export function useMetas() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveMetas(gimnasioId, usuarioId),
    queryFn: () => traerMetas(gimnasioId!, usuarioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

export function usePerfilParaMetas() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: clavePerfil(gimnasioId, usuarioId),
    queryFn: () => traerPerfilParaMetas(gimnasioId!, usuarioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

/** Día de entreno (D7): con lo que hay en el teléfono, que incluye lo pendiente de sincronizar. */
export function useHuboEntrenoHoy(hoy: FechaISO): boolean {
  const o = useOffline();
  const locales = useQuery({
    queryKey: [CLAVE_OFFLINE, o?.ctx.usuarioId ?? null, o?.ctx.gimnasioId ?? null, "progreso"],
    queryFn: () => o!.ctx.base.transaccion((tx) => entrenamientosLocales(tx, o!.ctx)),
    enabled: !!o,
  });
  return huboEntrenoEl(locales.data?.entrenamientos ?? [], hoy);
}

export interface MetasDeHoy {
  meta: MetaDeLaApp | null;
  /** Filas del último día guardado: una ("todos") o el par entreno/descanso. */
  configuracion: MetaDeLaApp[];
  huboEntreno: boolean;
  cargando: boolean;
  error: boolean;
  reintentar(): void;
}

export function useMetasDeHoy(): MetasDeHoy {
  const hoy = hoyIso();
  const metas = useMetas();
  const huboEntreno = useHuboEntrenoHoy(hoy);
  return useMemo(() => {
    const lista = metas.data ?? [];
    return {
      meta: metaDelDia(lista, hoy, huboEntreno),
      configuracion: configuracionVigente(lista, hoy),
      huboEntreno,
      cargando: metas.isPending && metas.fetchStatus !== "idle",
      error: !!metas.error && !metas.data,
      reintentar: () => void metas.refetch(),
    };
  }, [metas, hoy, huboEntreno]);
}

export function useGuardarMetas() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ config, perfil }: { config: ConfiguracionMetas; perfil: Partial<PerfilParaMetas> }) =>
      guardarMetas(gimnasioId!, hoyIso(), config, perfil),
    onSuccess: (r) => {
      if (!r.ok) return;
      void cliente.invalidateQueries({ queryKey: claveMetas(gimnasioId, usuarioId) });
      void cliente.invalidateQueries({ queryKey: clavePerfil(gimnasioId, usuarioId) });
    },
  });
}
