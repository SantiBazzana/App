import type { EdicionComida } from "@app/shared";
import { useInfiniteQuery, useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { AppState } from "react-native";
import {
  agruparPorDia,
  borrarFotoDeComida,
  guardarHoraYNota,
  TAMANIO_PAGINA_GALERIA,
  traerComida,
  traerComidas,
  urlsDeFotos,
  type ComidaGaleria,
  type FiltrosGaleria,
} from "@/lib/galeria-comidas";
import { useContextoEjercicios } from "./ejercicios";

/** Datos de la galería "Mis comidas" (C-30). */

/** La URL firmada dura 10 minutos; se renueva a los 8 (D7). */
export const RENOVAR_URL_MS = 8 * 60_000;

export function useGaleria(filtros: FiltrosGaleria) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const q = useInfiniteQuery({
    queryKey: ["galeria-comidas", gimnasioId, usuarioId, filtros.rango?.desde ?? null, filtros.rango?.hasta ?? null, filtros.momento],
    queryFn: ({ pageParam }) => traerComidas(gimnasioId!, usuarioId!, filtros, pageParam),
    initialPageParam: 0,
    getNextPageParam: (ultima, paginas) => (ultima.length === TAMANIO_PAGINA_GALERIA ? paginas.length * TAMANIO_PAGINA_GALERIA : undefined),
    enabled: !!gimnasioId && !!usuarioId,
  });
  const paginas = q.data?.pages ?? [];
  return { ...q, dias: agruparPorDia(paginas), paginas };
}

export function useComida(id: string | null) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: ["comida-galeria", gimnasioId, usuarioId, id],
    queryFn: () => traerComida(id!, gimnasioId!, usuarioId!),
    enabled: !!gimnasioId && !!usuarioId && !!id,
  });
}

/**
 * URLs firmadas, un pedido por página. Se renuevan solas, al volver a la app y cuando una imagen
 * falla (`renovar`).
 */
export function useUrlsDeFotos(paginas: readonly (readonly ComidaGaleria[])[]) {
  const cliente = useQueryClient();
  const grupos = paginas.map((p) => p.flatMap((c) => (c.foto ? [c.foto.ruta] : []))).filter((g) => g.length > 0);
  const urls = useQueries({
    queries: grupos.map((rutas) => ({
      queryKey: ["urls-fotos-comida", rutas],
      queryFn: () => urlsDeFotos(rutas),
      staleTime: RENOVAR_URL_MS,
      refetchInterval: RENOVAR_URL_MS,
    })),
    combine: (resultados) => Object.assign({}, ...resultados.map((r) => r.data ?? {})) as Record<string, string>,
  });
  const renovar = useCallback(
    (ruta: string) => void cliente.invalidateQueries({ queryKey: ["urls-fotos-comida"], predicate: (q) => (q.queryKey[1] as string[]).includes(ruta) }),
    [cliente],
  );
  useEffect(() => {
    const suscripcion = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void cliente.invalidateQueries({ queryKey: ["urls-fotos-comida"], stale: true });
    });
    return () => suscripcion.remove();
  }, [cliente]);
  return { urls, renovar };
}

function useRefrescarComidas() {
  const cliente = useQueryClient();
  return () => {
    for (const clave of ["galeria-comidas", "comida-galeria", "momento-con-foto"]) void cliente.invalidateQueries({ queryKey: [clave] });
  };
}

export function useGuardarHoraYNota(comidaId: string) {
  const refrescar = useRefrescarComidas();
  return useMutation({
    mutationFn: (edicion: EdicionComida) => guardarHoraYNota(comidaId, edicion),
    onSuccess: (r) => {
      if (r.ok) refrescar();
    },
  });
}

export function useBorrarFoto() {
  const refrescar = useRefrescarComidas();
  return useMutation({
    mutationFn: ({ id, ruta }: { id: string; ruta: string }) => borrarFotoDeComida(id, ruta),
    // También si falló: el archivo pudo borrarse y la fila no.
    onSettled: refrescar,
  });
}
