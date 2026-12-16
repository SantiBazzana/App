import { useQuery, useQueryClient } from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { almacenamientoSeguro } from "@/lib/almacenamiento-seguro";
import { listarRutinas, obtenerRutinas } from "@/lib/rutinas";
import { archivosDelTelefono } from "@/offline/archivos";
import { borrarDietas } from "@/offline/dieta-local";
import { arrancarOffline, type DependenciasOffline, type OfflineActivo } from "@/offline/arranque";
import { baseDeLaApp } from "@/offline/base/base-de-la-app";
import type { BaseLocal } from "@/offline/base/base-local";
import { anteriorDe } from "@/offline/cache-anterior";
import { ejerciciosSinConexion, rutinasSinConexion } from "@/offline/cache-catalogo";
import type { Contexto } from "@/offline/contexto";
import { obtenerDispositivo } from "@/offline/dispositivo";
import { adjuntarFoto, quitarFoto, type ArchivosFoto } from "@/offline/foto";
import { fuentesDelSistema, hayRed } from "@/offline/red";
import { servidorSupabase } from "@/offline/servidor-supabase";
import * as sesionLocal from "@/offline/sesion-local";
import { estadoSincronizacion, hayPendientes, reintentar } from "@/offline/sincronizador";
import { useCadenaDeLaApp } from "./cadena-de-la-app";
import { useSesion } from "./sesion";

/**
 * Capa offline en React (C-15, D1). Abre la base local, y con sesión y cadena activa arranca el
 * sincronizador; al cerrar sesión lo detiene. Los hooks leen con TanStack Query (clave "offline") y
 * cada acción invalida esas consultas. Las pantallas las arma C-16: acá no hay UI.
 */

interface ValorOffline {
  ctx: Contexto;
  archivos: ArchivosFoto;
  /** Corre el sincronizador ahora (al terminar o editar un entreno). */
  pedirSincronizacion(): void;
}

const ContextoOffline = createContext<ValorOffline | null>(null);
export const CLAVE_OFFLINE = "offline";

const dependenciasDeLaApp: DependenciasOffline = {
  servidor: servidorSupabase,
  fuentes: fuentesDelSistema,
  hayRed,
  rutinas: { listarRutinas, obtenerRutinas },
};

export function OfflineProvider({
  children,
  dependencias = dependenciasDeLaApp,
  abrir = baseDeLaApp,
  archivos = archivosDelTelefono,
}: {
  children: ReactNode;
  dependencias?: DependenciasOffline;
  abrir?: () => Promise<BaseLocal>;
  archivos?: ArchivosFoto;
}) {
  const { sesion, cargando } = useSesion();
  const { cadena } = useCadenaDeLaApp();
  const consultas = useQueryClient();
  const [base, setBase] = useState<BaseLocal | null>(null);
  const [dispositivoId, setDispositivoId] = useState<string | null>(null);
  const activo = useRef<OfflineActivo | null>(null);

  useEffect(() => {
    let vigente = true;
    void abrir().then((b) => vigente && setBase(b));
    void obtenerDispositivo(almacenamientoSeguro, randomUUID).then((d) => vigente && setDispositivoId(d));
    return () => {
      vigente = false;
    };
  }, [abrir]);

  const usuarioId = sesion?.user.id ?? null;
  // C-55 (D13): sin sesión no queda la dieta de nadie en el teléfono.
  useEffect(() => {
    if (base && !cargando && !usuarioId) void borrarDietas(base);
  }, [base, cargando, usuarioId]);
  const gimnasioId = cadena?.id ?? null;
  const ctx = useMemo<Contexto | null>(
    () =>
      base && dispositivoId && usuarioId && gimnasioId
        ? { base, usuarioId, gimnasioId, dispositivoId, ahora: () => new Date(), nuevoId: randomUUID }
        : null,
    [base, dispositivoId, usuarioId, gimnasioId],
  );

  const invalidar = useCallback(() => {
    void consultas.invalidateQueries({ queryKey: [CLAVE_OFFLINE] });
    // C-41: lo sincronizado puede haber cambiado el progreso de los desafíos y los logros.
    void consultas.invalidateQueries({ queryKey: ["desafios"] });
    void consultas.invalidateQueries({ queryKey: ["logros"] });
  }, [consultas]);

  useEffect(() => {
    if (!ctx) return;
    const a = arrancarOffline(ctx, dependencias, invalidar);
    activo.current = a;
    return () => {
      a.detener();
      activo.current = null;
    };
  }, [ctx, dependencias, invalidar]);

  const valor = useMemo<ValorOffline | null>(
    () => (ctx ? { ctx, archivos, pedirSincronizacion: () => activo.current?.disparador.pedir() } : null),
    [ctx, archivos],
  );

  return <ContextoOffline.Provider value={valor}>{children}</ContextoOffline.Provider>;
}

/** La capa offline del socio y la cadena activos, o null (sin sesión, sin cadena o sin proveedor). */
export const useOffline = () => useContext(ContextoOffline);

// C-26: las consultas de esta capa leen la base del teléfono, nunca la red: `networkMode: "always"`
// para que TanStack Query no las pause cuando cree que no hay conexión (navegador sin red).
const clave = (ctx: Contexto | undefined, ...resto: readonly unknown[]) =>
  [CLAVE_OFFLINE, ctx?.usuarioId ?? null, ctx?.gimnasioId ?? null, ...resto] as const;

export function useSesionEnCurso() {
  const o = useOffline();
  return useQuery({
    networkMode: "always",
    queryKey: clave(o?.ctx, "en-curso"),
    queryFn: () => sesionLocal.sesionEnCurso(o!.ctx),
    enabled: !!o,
  });
}

export function useEntrenamientoLocal(id: string | null) {
  const o = useOffline();
  return useQuery({
    networkMode: "always",
    queryKey: clave(o?.ctx, "entrenamiento", id),
    queryFn: () => sesionLocal.leerEntrenamiento(o!.ctx, id!),
    enabled: !!o && !!id,
  });
}

export function useEstadoSincronizacion() {
  const o = useOffline();
  return useQuery({
    networkMode: "always",
    queryKey: clave(o?.ctx, "estado"),
    queryFn: () => estadoSincronizacion(o!.ctx),
    enabled: !!o,
  });
}

export function useAnterior(ejercicioId: string) {
  const o = useOffline();
  return useQuery({
    networkMode: "always",
    queryKey: clave(o?.ctx, "anterior", ejercicioId),
    queryFn: () => o!.ctx.base.transaccion((tx) => anteriorDe(tx, o!.ctx, ejercicioId)),
    enabled: !!o,
  });
}

export function useCatalogoSinConexion() {
  const o = useOffline();
  return useQuery({
    networkMode: "always",
    queryKey: clave(o?.ctx, "catalogo"),
    queryFn: async () => ({ rutinas: await rutinasSinConexion(o!.ctx), ejercicios: await ejerciciosSinConexion(o!.ctx) }),
    enabled: !!o,
  });
}

/**
 * Las operaciones de la sesión (D5), atadas al socio y la cadena activos. Cada una invalida las
 * consultas offline; las que dejan algo para mandar piden sincronizar.
 */
export function useAccionesOffline() {
  const o = useOffline();
  const consultas = useQueryClient();
  return useMemo(() => {
    if (!o) return null;
    const { ctx, archivos, pedirSincronizacion } = o;
    const despues = async <T,>(p: Promise<T>, sincronizar = false): Promise<T> => {
      const r = await p;
      await consultas.invalidateQueries({ queryKey: [CLAVE_OFFLINE] });
      if (sincronizar) pedirSincronizacion();
      return r;
    };
    return {
      empezar: (d: sesionLocal.Empezar) => despues(sesionLocal.empezar(ctx, d)),
      agregarEjercicio: (id: string, ej: sesionLocal.EjercicioParaEmpezar) => despues(sesionLocal.agregarEjercicio(ctx, id, ej), true),
      quitarEjercicio: (id: string) => despues(sesionLocal.quitarEjercicio(ctx, id), true),
      reordenarEjercicios: (id: string, ids: readonly string[]) => despues(sesionLocal.reordenarEjercicios(ctx, id, ids), true),
      editarEjercicio: (id: string, c: Parameters<typeof sesionLocal.editarEjercicio>[2]) =>
        despues(sesionLocal.editarEjercicio(ctx, id, c), true),
      reemplazarEjercicio: (id: string, nuevo: Parameters<typeof sesionLocal.reemplazarEjercicio>[2]) =>
        despues(sesionLocal.reemplazarEjercicio(ctx, id, nuevo)),
      agregarSerie: (id: string) => despues(sesionLocal.agregarSerie(ctx, id), true),
      editarSerie: (id: string, c: sesionLocal.CambiosSerie) => despues(sesionLocal.editarSerie(ctx, id, c), true),
      marcarSerie: (id: string, completada: boolean) => despues(sesionLocal.marcarSerie(ctx, id, completada), true),
      quitarSerie: (id: string) => despues(sesionLocal.quitarSerie(ctx, id), true),
      terminar: (id: string, d: sesionLocal.CambiosEntrenamiento) => despues(sesionLocal.terminar(ctx, id, d), true),
      descartar: (id: string) =>
        despues(
          sesionLocal.descartar(ctx, id).then(async (r) => {
            if (r.fotoLocal) await archivos.borrar(r.fotoLocal);
          }),
        ),
      editarEntrenamiento: (id: string, c: sesionLocal.CambiosEntrenamiento) =>
        despues(sesionLocal.editarEntrenamiento(ctx, id, c), true),
      borrarEntrenamiento: (id: string) => despues(sesionLocal.borrarEntrenamiento(ctx, id), true),
      adjuntarFoto: (id: string, origen: string) => despues(adjuntarFoto(ctx, archivos, id, origen), true),
      quitarFoto: (id: string) => despues(quitarFoto(ctx, archivos, id), true),
      reintentar: (id: string) => despues(reintentar(ctx, id), true),
      /** Para avisar antes de cerrar sesión (D8). */
      hayPendientes: () => hayPendientes(ctx.base, ctx.usuarioId),
    };
  }, [o, consultas]);
}
