import type { FechaISO, MomentoComida } from "@app/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { fotoDeAnalisis, momentoConFoto, traerAccesoIa, traerFotoAnalizada, traerFotosPorRevisar, urlDeFotoDeComida } from "@/lib/foto-plato";
import { useContextoEjercicios } from "./ejercicios";

/** Datos de la foto del plato (C-29). Las claves incluyen persona y cadena. */

/** Cada cuánto se vuelve a mirar un análisis que todavía no terminó. */
export const REVISAR_ANALISIS_MS = 4000;

export function useAccesoIa() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: ["acceso-ia", gimnasioId, usuarioId],
    queryFn: () => traerAccesoIa(gimnasioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

export function useFotoAnalizada(fotoId: string | null) {
  return useQuery({
    queryKey: ["foto-analizada", fotoId],
    queryFn: () => traerFotoAnalizada(fotoId!),
    enabled: !!fotoId,
    refetchInterval: (q) => {
      const estado = q.state.data?.estado;
      return estado === "analizando" || estado === "reintentando" ? REVISAR_ANALISIS_MS : false;
    },
  });
}

export function useFotosPorRevisar() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: ["fotos-por-revisar", gimnasioId, usuarioId],
    queryFn: () => traerFotosPorRevisar(gimnasioId!),
    enabled: !!gimnasioId && !!usuarioId,
    refetchInterval: (q) => (q.state.data?.some((f) => f.estado !== "listo") ? REVISAR_ANALISIS_MS * 3 : false),
  });
}

export function useUrlDeFoto(ruta: string | null) {
  return useQuery({
    queryKey: ["url-foto-comida", ruta],
    queryFn: () => urlDeFotoDeComida(ruta!),
    enabled: !!ruta,
    staleTime: 8 * 60_000,
  });
}

export function useMomentoConFoto(fecha: FechaISO, momento: MomentoComida) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: ["momento-con-foto", gimnasioId, usuarioId, fecha, momento],
    queryFn: () => momentoConFoto(gimnasioId!, usuarioId!, fecha, momento),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

export function useFotoDeAnalisis(analisisId: string | null) {
  return useQuery({
    queryKey: ["foto-de-analisis", analisisId],
    queryFn: () => fotoDeAnalisis(analisisId!),
    enabled: !!analisisId,
  });
}

/** Después de analizar, guardar o descartar: cuota, pendientes y diario pueden haber cambiado. */
export function useRefrescarFotos() {
  const cliente = useQueryClient();
  return useCallback(() => {
    for (const clave of ["acceso-ia", "fotos-por-revisar", "foto-analizada", "momento-con-foto", "diario", "recientes", "galeria-comidas", "comida-galeria"]) {
      void cliente.invalidateQueries({ queryKey: [clave] });
    }
  }, [cliente]);
}
