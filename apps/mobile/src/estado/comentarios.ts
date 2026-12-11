import type { MiComentario, NoLeidos } from "@app/shared";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import {
  COMENTARIOS_POR_PAGINA,
  guardarEnTelefono,
  leerDelTelefono,
  marcarLeidos,
  traerMisComentarios,
  traerNoLeidos,
  type CursorComentarios,
} from "@/lib/comentarios";
import { hayRed } from "@/offline/red";
import { useContextoEjercicios } from "./ejercicios";

/**
 * Comentarios del entrenador (C-40, design D8). Con conexión: del servidor, y al abrir la pantalla
 * quedan leídos. Sin conexión: la última lista que bajó el teléfono, sin marcar nada.
 */

export type OrigenComentarios = "cargando" | "servidor" | "sin_conexion" | "error";

class SinConexion extends Error {
  constructor() {
    super("SIN_CONEXION");
    this.name = "SinConexion";
  }
}

async function delServidor<T>(leer: () => Promise<T>): Promise<T> {
  try {
    return await leer();
  } catch (e) {
    if (!(await hayRed())) throw new SinConexion();
    throw e;
  }
}

export const claveComentarios = (gimnasioId: string | null, usuarioId: string | null) => ["comentarios", gimnasioId, usuarioId] as const;

/** Cantidad de no leídos y el último, para la tarjeta de Inicio y la fila de Perfil. */
export function useNoLeidos(): NoLeidos | null {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const q = useQuery({
    queryKey: [...claveComentarios(gimnasioId, usuarioId), "no-leidos"],
    queryFn: () => traerNoLeidos(gimnasioId!),
    enabled: !!gimnasioId && !!usuarioId,
    retry: false,
  });
  return q.data ?? null;
}

export interface MisComentarios {
  comentarios: MiComentario[];
  origen: OrigenComentarios;
  hayMas: boolean;
  cargandoMas: boolean;
  verMas(): void;
  reintentar(): void;
}

export function useMisComentarios(): MisComentarios {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  const clave = claveComentarios(gimnasioId, usuarioId);
  const activo = !!gimnasioId && !!usuarioId;

  const servidor = useInfiniteQuery({
    queryKey: [...clave, "lista"],
    queryFn: ({ pageParam }) => delServidor(() => traerMisComentarios(gimnasioId!, pageParam)),
    initialPageParam: null as CursorComentarios | null,
    getNextPageParam: (ultima) => {
      const c = ultima.at(-1);
      return ultima.length === COMENTARIOS_POR_PAGINA && c ? { creadoEn: c.creadoEn, id: c.id } : undefined;
    },
    enabled: activo,
    retry: false,
  });
  const copia = useQuery({
    queryKey: [...clave, "copia"],
    queryFn: () => leerDelTelefono(usuarioId!, gimnasioId!),
    // Lee el teléfono: no depende de la red.
    networkMode: "always",
    enabled: activo,
  });

  const delServidorPlano = useMemo(() => servidor.data?.pages.flat() ?? null, [servidor.data]);

  // La primera página queda guardada para mirarla sin conexión.
  const primera = servidor.data?.pages[0];
  useEffect(() => {
    if (primera && usuarioId && gimnasioId) void guardarEnTelefono(usuarioId, gimnasioId, primera);
  }, [primera, usuarioId, gimnasioId]);

  // Abrir con conexión marca leídos los que se ven. La marca "Nuevo" sigue en pantalla hasta salir.
  const marcados = useRef(new Set<string>());
  useEffect(() => {
    if (!delServidorPlano) return;
    const ids = delServidorPlano.filter((c) => !c.leido && !marcados.current.has(c.id)).map((c) => c.id);
    if (ids.length === 0) return;
    for (const id of ids) marcados.current.add(id);
    void marcarLeidos(ids)
      .then(() => cliente.invalidateQueries({ queryKey: [...clave, "no-leidos"] }))
      .catch(() => {
        // Si falla, quedan sin leer y se vuelve a intentar la próxima vez que abra la pantalla.
        for (const id of ids) marcados.current.delete(id);
      });
  }, [delServidorPlano, cliente, clave]);

  let origen: OrigenComentarios;
  if (delServidorPlano) origen = "servidor";
  else if (servidor.error instanceof SinConexion) origen = "sin_conexion";
  else if (servidor.error) origen = "error";
  else origen = "cargando";

  return {
    comentarios: delServidorPlano ?? (origen === "sin_conexion" ? (copia.data ?? []) : []),
    origen,
    hayMas: !!servidor.hasNextPage,
    cargandoMas: servidor.isFetchingNextPage,
    verMas: () => void servidor.fetchNextPage(),
    reintentar: () => void servidor.refetch(),
  };
}
