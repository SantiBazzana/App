import type { DesafiosDeLaApp, FilaRanking, Logro } from "@app/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import {
  dejar,
  desafiosGuardados,
  logrosGuardados,
  marcarVistos,
  participar,
  rankingGuardado,
  traerDesafios,
  traerLogros,
  traerRanking,
} from "@/lib/desafios";
import { hayRed } from "@/offline/red";
import { useContextoEjercicios } from "./ejercicios";

/**
 * Desafíos, ranking y logros (C-41, design D9). Con conexión: del servidor. Sin conexión: la última
 * copia del teléfono. Al sincronizar un entrenamiento se invalidan las dos claves (estado/offline).
 */

export const CLAVE_DESAFIOS = "desafios";
export const CLAVE_LOGROS = "logros";

export type OrigenDatos = "cargando" | "servidor" | "sin_conexion" | "error";

class SinConexion extends Error {
  constructor() {
    super("SIN_CONEXION");
    this.name = "SinConexion";
  }
}

interface Lectura<T> {
  datos: T | null;
  origen: OrigenDatos;
  reintentar(): void;
}

function useConCopia<T>(clave: readonly unknown[], activo: boolean, traer: () => Promise<T>, guardado: () => Promise<T | null>): Lectura<T> {
  const servidor = useQuery({
    queryKey: [...clave, "servidor"],
    queryFn: async () => {
      try {
        return await traer();
      } catch (e) {
        if (!(await hayRed())) throw new SinConexion();
        throw e;
      }
    },
    enabled: activo,
    retry: false,
    // El error de red llega como "sin conexión" en vez de quedar la consulta en pausa.
    networkMode: "always",
  });
  const local = useQuery({ queryKey: [...clave, "copia"], queryFn: guardado, enabled: activo && !!servidor.error, networkMode: "always", gcTime: 0 });
  const sinConexion = servidor.error instanceof SinConexion;
  const datos = sinConexion ? (local.data ?? null) : (servidor.data ?? null);
  let origen: OrigenDatos = "cargando";
  if (sinConexion) origen = local.isPending ? "cargando" : "sin_conexion";
  else if (servidor.data !== undefined) origen = "servidor";
  else if (servidor.error) origen = "error";
  return { datos, origen, reintentar: () => void servidor.refetch() };
}

export function useDesafios(): Lectura<DesafiosDeLaApp> {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useConCopia(
    [CLAVE_DESAFIOS, gimnasioId, usuarioId],
    !!gimnasioId && !!usuarioId,
    () => traerDesafios(usuarioId!, gimnasioId!),
    () => desafiosGuardados(usuarioId!, gimnasioId!),
  );
}

export function useRanking(desafioId: string, habilitado: boolean): Lectura<FilaRanking[]> {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useConCopia(
    [CLAVE_DESAFIOS, gimnasioId, usuarioId, "ranking", desafioId],
    habilitado && !!gimnasioId && !!usuarioId,
    () => traerRanking(usuarioId!, gimnasioId!, desafioId),
    () => rankingGuardado(usuarioId!, gimnasioId!, desafioId),
  );
}

export function useLogros(): Lectura<Logro[]> {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useConCopia(
    [CLAVE_LOGROS, gimnasioId, usuarioId],
    !!gimnasioId && !!usuarioId,
    () => traerLogros(usuarioId!, gimnasioId!),
    () => logrosGuardados(usuarioId!, gimnasioId!),
  );
}

/** Sumarse, cambiar el alias o salir; después se vuelven a pedir la lista, el ranking y los logros. */
export function useAccionesDeDesafio() {
  const cliente = useQueryClient();
  const refrescar = () =>
    Promise.all([cliente.invalidateQueries({ queryKey: [CLAVE_DESAFIOS] }), cliente.invalidateQueries({ queryKey: [CLAVE_LOGROS] })]);
  return {
    async participar(desafioId: string, alias: string | null) {
      await participar(desafioId, alias);
      await refrescar();
    },
    async dejar(desafioId: string) {
      await dejar(desafioId);
      await refrescar();
    },
  };
}

/** Marca como vistos los logros que se están mostrando, una sola vez cada uno. */
export function useMarcarVistos(claves: readonly string[]) {
  const { gimnasioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  const marcados = useRef(new Set<string>());
  const pendientes = claves.join(",");
  useEffect(() => {
    if (!gimnasioId) return;
    const nuevas = pendientes.split(",").filter((c) => c && !marcados.current.has(c));
    if (nuevas.length === 0) return;
    for (const c of nuevas) marcados.current.add(c);
    void marcarVistos(gimnasioId, nuevas)
      .then(() => cliente.invalidateQueries({ queryKey: [CLAVE_LOGROS] }))
      .catch(() => {
        // Sin conexión quedan sin ver: Inicio los vuelve a anunciar.
        for (const c of nuevas) marcados.current.delete(c);
      });
  }, [pendientes, gimnasioId, cliente]);
}
