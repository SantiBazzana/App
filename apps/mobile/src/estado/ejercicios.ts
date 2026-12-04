import type { EjercicioPersonalizado, Equipamiento, Musculo } from "@app/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  borrarEjercicio,
  borrarFotoSinUso,
  buscarEjercicios,
  crearEjercicio,
  duplicarEjercicio,
  editarEjercicio,
  obtenerEjercicio,
  TAMANIO_PAGINA,
  urlFirmada,
} from "@/lib/ejercicios";
import { guardarEjercicios } from "@/offline/cache-catalogo";
import { useCadenaDeLaApp } from "./cadena-de-la-app";
import { useOffline } from "./offline";
import { useSesion } from "./sesion";

/** Debounce del texto de búsqueda (D2). */
export const DEBOUNCE_BUSQUEDA_MS = 250;
/** La URL firmada dura 10 minutos; se reusa 8 (D6). */
const FRESCURA_URL_MS = 8 * 60 * 1000;

export function useDemorado<T>(valor: T, ms: number): T {
  const [demorado, setDemorado] = useState(valor);
  useEffect(() => {
    const id = setTimeout(() => setDemorado(valor), ms);
    return () => clearTimeout(id);
  }, [valor, ms]);
  return demorado;
}

/** Cadena activa, persona y si se puede escribir (cadena suspendida = solo lectura, D7). */
export function useContextoEjercicios() {
  const { cadena, servicio } = useCadenaDeLaApp();
  const { sesion } = useSesion();
  return {
    gimnasioId: cadena?.id ?? null,
    usuarioId: sesion?.user.id ?? null,
    soloLectura: servicio === "suspendido",
  };
}

export const claveEjercicios = (gimnasioId: string | null) => ["ejercicios", gimnasioId] as const;

export function useBuscarEjercicios(texto: string, equipamientos: readonly Equipamiento[], musculos: readonly Musculo[]) {
  const { gimnasioId } = useContextoEjercicios();
  const textoDemorado = useDemorado(texto, DEBOUNCE_BUSQUEDA_MS);
  const offline = useOffline();
  return useInfiniteQuery({
    queryKey: [...claveEjercicios(gimnasioId), "buscar", textoDemorado.trim(), equipamientos, musculos],
    queryFn: async ({ pageParam }) => {
      const pagina = await buscarEjercicios({ gimnasioId: gimnasioId!, texto: textoDemorado, equipamientos, musculos }, pageParam);
      // C-15 D12: write-through para poder agregarlos a una sesión sin conexión.
      if (offline) void guardarEjercicios(offline.ctx, pagina).catch(() => undefined);
      return pagina;
    },
    initialPageParam: 0,
    getNextPageParam: (ultima, paginas) => (ultima.length === TAMANIO_PAGINA ? paginas.length : undefined),
    enabled: !!gimnasioId,
  });
}

export function useEjercicio(id: string | undefined) {
  const { gimnasioId } = useContextoEjercicios();
  return useQuery({
    queryKey: [...claveEjercicios(gimnasioId), "ficha", id],
    queryFn: () => obtenerEjercicio(id!),
    enabled: !!id,
  });
}

export function useUrlFoto(ruta: string | null | undefined) {
  return useQuery({
    queryKey: ["foto-ejercicio", ruta],
    queryFn: () => urlFirmada(ruta!),
    enabled: !!ruta,
    staleTime: FRESCURA_URL_MS,
    gcTime: FRESCURA_URL_MS,
  });
}

export interface DatosGuardar {
  datos: EjercicioPersonalizado;
  mediaPath: string | null;
  /** Foto que tenía antes (al editar): se borra si quedó sin uso. */
  mediaPathAnterior?: string | null;
}

export function useMutacionesEjercicio() {
  const cliente = useQueryClient();
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const invalidar = () => cliente.invalidateQueries({ queryKey: claveEjercicios(gimnasioId) });
  const limpiarFoto = async (anterior: string | null | undefined, actual: string | null) => {
    if (anterior && anterior !== actual && usuarioId) await borrarFotoSinUso(anterior, usuarioId);
  };

  const crear = useMutation({
    mutationFn: ({ datos, mediaPath }: DatosGuardar) => crearEjercicio(gimnasioId!, usuarioId!, datos, mediaPath),
    onSuccess: invalidar,
  });
  const editar = useMutation({
    mutationFn: async ({ id, datos, mediaPath, mediaPathAnterior }: DatosGuardar & { id: string }) => {
      await editarEjercicio(id, datos, mediaPath);
      await limpiarFoto(mediaPathAnterior, mediaPath);
    },
    onSuccess: invalidar,
  });
  const duplicar = useMutation({
    mutationFn: (id: string) => duplicarEjercicio(id, gimnasioId!),
    onSuccess: invalidar,
  });
  const borrar = useMutation({
    mutationFn: async ({ id, mediaPath }: { id: string; mediaPath: string | null }) => {
      await borrarEjercicio(id);
      await limpiarFoto(mediaPath, null);
    },
    onSuccess: invalidar,
  });
  return { crear, editar, duplicar, borrar };
}
