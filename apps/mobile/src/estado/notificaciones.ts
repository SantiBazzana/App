import {
  PREFERENCIAS_NOTIFICACION_POR_DEFECTO,
  type Notificacion,
  type PreferenciasDeNotificacion,
  type ResumenDeLaSemana,
} from "@app/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";
import {
  estadoDelPermiso,
  guardarPreferencias,
  marcarLeida,
  NOTIFICACIONES_POR_PAGINA,
  pedirPermiso,
  registrarEsteTelefono,
  reprogramarRecordatorios,
  traerNotificaciones,
  traerPreferencias,
  traerResumen,
  traerSinLeer,
  type CursorNotificaciones,
  type EstadoPermiso,
} from "@/lib/notificaciones";
import { hayRed } from "@/offline/red";
import { useContextoEjercicios } from "./ejercicios";

/** Notificaciones, preferencias, permiso y resumen semanal (C-43). Todo se lee del servidor con la sesión del socio. */

class SinConexion extends Error {
  constructor() {
    super("SIN_CONEXION");
    this.name = "SinConexion";
  }
}

export const claveNotificaciones = (gimnasioId: string | null, usuarioId: string | null) => ["notificaciones", gimnasioId, usuarioId] as const;

/** Cantidad sin leer, para la campana de Inicio y la fila de Perfil. */
export function useSinLeer(): number {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const q = useQuery({
    queryKey: [...claveNotificaciones(gimnasioId, usuarioId), "sin-leer"],
    queryFn: () => traerSinLeer(gimnasioId!),
    enabled: !!gimnasioId && !!usuarioId,
    retry: false,
  });
  return q.data ?? 0;
}

export interface MisNotificaciones {
  notificaciones: Notificacion[];
  estado: "cargando" | "listo" | "sin_conexion" | "error";
  hayMas: boolean;
  cargandoMas: boolean;
  verMas(): void;
  reintentar(): void;
  marcarLeida(id: string): Promise<void>;
}

export function useMisNotificaciones(): MisNotificaciones {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  const clave = claveNotificaciones(gimnasioId, usuarioId);
  const q = useInfiniteQuery({
    queryKey: [...clave, "lista"],
    queryFn: async ({ pageParam }) => {
      try {
        return await traerNotificaciones(gimnasioId!, pageParam);
      } catch (e) {
        if (!(await hayRed())) throw new SinConexion();
        throw e;
      }
    },
    initialPageParam: null as CursorNotificaciones | null,
    getNextPageParam: (ultima) => {
      const n = ultima.at(-1);
      return ultima.length === NOTIFICACIONES_POR_PAGINA && n ? { creadoEn: n.creada_en, id: n.id } : undefined;
    },
    enabled: !!gimnasioId && !!usuarioId,
    retry: false,
  });

  const leer = useCallback(
    async (id: string) => {
      await marcarLeida(id);
      await cliente.invalidateQueries({ queryKey: clave });
    },
    [cliente, clave],
  );

  const estado = q.data ? "listo" : q.error ? (q.error instanceof SinConexion ? "sin_conexion" : "error") : "cargando";
  return {
    notificaciones: q.data?.pages.flat() ?? [],
    estado,
    hayMas: !!q.hasNextPage,
    cargandoMas: q.isFetchingNextPage,
    verMas: () => void q.fetchNextPage(),
    reintentar: () => void q.refetch(),
    marcarLeida: leer,
  };
}

export function usePermisoDePush(): { permiso: EstadoPermiso | null; pedir(): Promise<EstadoPermiso>; actualizar(): Promise<void> } {
  const [permiso, setPermiso] = useState<EstadoPermiso | null>(null);
  const actualizar = useCallback(async () => setPermiso(await estadoDelPermiso()), []);
  useEffect(() => {
    void estadoDelPermiso().then(setPermiso);
    // Si la persona vuelve de los ajustes del teléfono, el permiso pudo cambiar.
    const suscripcion = AppState.addEventListener("change", (e) => {
      if (e === "active") void estadoDelPermiso().then(setPermiso);
    });
    return () => suscripcion.remove();
  }, []);
  const { gimnasioId } = useContextoEjercicios();
  const pedir = useCallback(async () => {
    const nuevo = await pedirPermiso();
    setPermiso(nuevo);
    if (nuevo === "concedido" && gimnasioId) await registrarEsteTelefono(gimnasioId);
    return nuevo;
  }, [gimnasioId]);
  return { permiso, pedir, actualizar };
}

export function usePreferenciasDeNotificacion() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  const clave = [...claveNotificaciones(gimnasioId, usuarioId), "preferencias"] as const;
  const q = useQuery({
    queryKey: clave,
    queryFn: () => traerPreferencias(gimnasioId!, usuarioId!),
    enabled: !!gimnasioId && !!usuarioId,
    retry: false,
  });
  const guardar = useMutation({
    mutationFn: (p: PreferenciasDeNotificacion) => guardarPreferencias(gimnasioId!, p),
    onMutate: async (p) => {
      await cliente.cancelQueries({ queryKey: clave });
      const antes = cliente.getQueryData<PreferenciasDeNotificacion>(clave);
      cliente.setQueryData(clave, p);
      return { antes };
    },
    onError: (_e, _p, ctx) => cliente.setQueryData(clave, ctx?.antes),
    onSettled: () => void cliente.invalidateQueries({ queryKey: clave }),
  });
  return { preferencias: q.data ?? PREFERENCIAS_NOTIFICACION_POR_DEFECTO, cargando: q.isPending, guardar };
}

export function useResumenSemanal(semana: string | null): {
  resumen: ResumenDeLaSemana | null;
  estado: "cargando" | "listo" | "error";
  reintentar(): void;
} {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const q = useQuery({
    queryKey: [...claveNotificaciones(gimnasioId, usuarioId), "resumen", semana],
    queryFn: () => traerResumen(gimnasioId!, semana),
    enabled: !!gimnasioId && !!usuarioId,
    retry: false,
  });
  return { resumen: q.data ?? null, estado: q.data ? "listo" : q.error ? "error" : "cargando", reintentar: () => void q.refetch() };
}

/** Al abrir la app con el permiso ya concedido: renueva el token y deja programados los recordatorios. */
export function useRegistroDePush(): void {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  useEffect(() => {
    if (!gimnasioId || !usuarioId) return;
    void (async () => {
      if ((await estadoDelPermiso()) !== "concedido") return;
      await registrarEsteTelefono(gimnasioId);
      await reprogramarRecordatorios(usuarioId, gimnasioId, { entrenoHoy: false });
    })();
  }, [gimnasioId, usuarioId]);
}

/** Tocar una push abre la pantalla que corresponde (D9). */
export function irAlDestino(tipo: unknown, id?: unknown): void {
  if (tipo === "analisis_ia" && typeof id === "string") router.push({ pathname: "/nutricion/foto-resultado", params: { analisisId: id } });
  else if (tipo === "meta_profesional" || tipo === "meta_nutricionista" || tipo === "deficit_nutricionista") router.push("/nutricion/metas");
  else if (tipo === "dieta") router.push("/nutricion/mi-dieta");
  else if (tipo === "comentario") router.push("/comentarios");
  else if (tipo === "resumen") router.push("/resumen-semanal");
  else if (tipo === "fin_de_servicio") router.push("/exportar-datos");
  else router.push("/notificaciones");
}

export function useAperturaDePush(activa: boolean): void {
  useEffect(() => {
    if (!activa) return;
    const suscripcion = Notifications.addNotificationResponseReceivedListener((r) => {
      const datos = r.notification.request.content.data as { tipo?: unknown; id?: unknown } | undefined;
      if (datos?.tipo) irAlDestino(datos.tipo, datos.id);
    });
    return () => suscripcion.remove();
  }, [activa]);
}
