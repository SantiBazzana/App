import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { traerSeriesParaExportar } from "@/lib/exportar-historial";
import { combinarHistorial, seriesLocalesParaExportar, type FilaDeExportacion, type HistorialLocal } from "@/offline/historial-local";
import { useCadenaDeLaApp } from "./cadena-de-la-app";
import { CLAVE_OFFLINE, useCatalogoSinConexion, useOffline } from "./offline";
import { useHayRed } from "./red";

/**
 * Datos de "Exportar mi historial" (C-19, design D2 y D5). Hace falta conexión: el servidor tiene
 * todo el historial y el teléfono solo los últimos 90 días. A lo del servidor se le suma lo del
 * teléfono que todavía no llegó, sin duplicar. Lo local cuelga de la clave "offline", así se
 * refresca cuando termina o se sincroniza un entreno.
 */

export type EstadoExportacion = "cargando" | "listo" | "sin_conexion" | "error";

export interface HistorialParaExportar {
  estado: EstadoExportacion;
  filas: FilaDeExportacion[];
  /** Entrenamientos terminados del teléfono que el servidor todavía no tiene. */
  pendientes: number;
  reintentar(): void;
}

const SIN_LOCALES: HistorialLocal = { filas: [], borrados: [], pendientes: [] };

export function useHistorialParaExportar(): HistorialParaExportar {
  const o = useOffline();
  const { cadena } = useCadenaDeLaApp();
  const conectado = useHayRed();
  const catalogo = useCatalogoSinConexion();
  const nombres = useMemo(() => new Map((catalogo.data?.ejercicios ?? []).map((e) => [e.id, e.nombre])), [catalogo.data]);

  const locales = useQuery({
    queryKey: [CLAVE_OFFLINE, o?.ctx.usuarioId ?? null, o?.ctx.gimnasioId ?? null, "exportar-historial", catalogo.dataUpdatedAt],
    queryFn: () => o!.ctx.base.transaccion((tx) => seriesLocalesParaExportar(tx, o!.ctx, nombres)),
    // C-26: lee la base del teléfono; no depende de la red.
    networkMode: "always",
    enabled: !!o && !catalogo.isPending,
  });
  const servidor = useQuery({
    queryKey: ["exportar-historial", cadena?.id ?? null, o?.ctx.usuarioId ?? null],
    queryFn: () => traerSeriesParaExportar(cadena!.id),
    enabled: conectado && !!cadena,
    retry: false,
  });

  const delTelefono = o ? locales.data : SIN_LOCALES;
  const filas = useMemo(
    () => (servidor.data && delTelefono ? combinarHistorial(servidor.data, delTelefono) : []),
    [servidor.data, delTelefono],
  );

  let estado: EstadoExportacion = "listo";
  if (!conectado) estado = "sin_conexion";
  else if (servidor.error || locales.error) estado = "error";
  else if (!servidor.data || !delTelefono) estado = "cargando";

  return {
    estado,
    filas,
    pendientes: delTelefono?.pendientes.length ?? 0,
    reintentar: () => {
      void servidor.refetch();
      if (locales.error) void locales.refetch();
    },
  };
}
