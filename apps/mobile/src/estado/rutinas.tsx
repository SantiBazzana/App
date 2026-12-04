import {
  agruparConSiguiente,
  moverEjercicio,
  normalizarSuperseries,
  quitarDeSuperserie,
  type EjercicioDeRutinaEntrada,
  type Rutina,
} from "@app/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Ejercicio } from "@/lib/ejercicios";
import {
  borrarCarpeta,
  borrarRutina,
  copiarRutina,
  crearCarpeta,
  guardarRutina,
  listarCarpetas,
  listarRutinas,
  moverACarpeta,
  obtenerRutina,
  renombrarCarpeta,
  type DetalleRutina,
  type InfoEjercicio,
} from "@/lib/rutinas";
import { guardarRutina as guardarRutinaSinConexion, rutinaSinConexion } from "@/offline/cache-catalogo";
import { useContextoEjercicios } from "./ejercicios";
import { CLAVE_OFFLINE, useOffline } from "./offline";

/** Cadena activa, persona y si se puede escribir: el mismo criterio que la biblioteca (D11). */
export const useContextoRutinas = useContextoEjercicios;

export const claveRutinas = (gimnasioId: string | null) => ["rutinas", gimnasioId] as const;

export function useRutinas() {
  const { gimnasioId } = useContextoRutinas();
  return useQuery({
    queryKey: [...claveRutinas(gimnasioId), "lista"],
    queryFn: () => listarRutinas(gimnasioId!),
    enabled: !!gimnasioId,
  });
}

export function useCarpetas() {
  const { gimnasioId, usuarioId } = useContextoRutinas();
  return useQuery({
    queryKey: [...claveRutinas(gimnasioId), "carpetas", usuarioId],
    queryFn: () => listarCarpetas(gimnasioId!, usuarioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

export function useRutina(id: string | undefined) {
  const { gimnasioId } = useContextoRutinas();
  const offline = useOffline();
  return useQuery({
    queryKey: [...claveRutinas(gimnasioId), "detalle", id],
    queryFn: async () => {
      const rutina = await obtenerRutina(id!);
      // C-15 D12: write-through a la caché para poder empezarla sin conexión. Un fallo acá no molesta.
      if (offline) void guardarRutinaSinConexion(offline.ctx, rutina).catch(() => undefined);
      return rutina;
    },
    enabled: !!id,
  });
}

/** C-16 (D11): la última versión guardada en el teléfono, para mostrarla y empezarla sin conexión. */
export function useRutinaGuardada(id: string | undefined, habilitada: boolean) {
  const offline = useOffline();
  return useQuery({
    queryKey: [CLAVE_OFFLINE, offline?.ctx.usuarioId ?? null, offline?.ctx.gimnasioId ?? null, "rutina", id],
    queryFn: () => rutinaSinConexion(offline!.ctx, id!),
    enabled: !!offline && !!id && habilitada,
  });
}

export function useMutacionesRutina() {
  const cliente = useQueryClient();
  const { gimnasioId, usuarioId } = useContextoRutinas();
  const invalidar = () => cliente.invalidateQueries({ queryKey: claveRutinas(gimnasioId) });

  const guardar = useMutation({
    mutationFn: ({ id, rutina }: { id: string | null; rutina: Rutina }) => guardarRutina(gimnasioId!, id, rutina),
    onSuccess: invalidar,
  });
  const copiar = useMutation({ mutationFn: (id: string) => copiarRutina(id, gimnasioId!), onSuccess: invalidar });
  const borrar = useMutation({ mutationFn: (id: string) => borrarRutina(id), onSuccess: invalidar });
  const mover = useMutation({
    mutationFn: ({ id, carpetaId }: { id: string; carpetaId: string | null }) => moverACarpeta(id, carpetaId),
    onSuccess: invalidar,
  });
  const crearCarpetaM = useMutation({
    mutationFn: ({ nombre, orden }: { nombre: string; orden: number }) => crearCarpeta(gimnasioId!, usuarioId!, nombre, orden),
    onSuccess: invalidar,
  });
  const renombrarCarpetaM = useMutation({
    mutationFn: ({ id, nombre }: { id: string; nombre: string }) => renombrarCarpeta(id, nombre),
    onSuccess: invalidar,
  });
  const borrarCarpetaM = useMutation({ mutationFn: (id: string) => borrarCarpeta(id), onSuccess: invalidar });
  return {
    guardar,
    copiar,
    borrar,
    mover,
    crearCarpeta: crearCarpetaM,
    renombrarCarpeta: renombrarCarpetaM,
    borrarCarpeta: borrarCarpetaM,
  };
}

// ---------------------------------------------------------------------------
// Borrador del editor (D4): vive en memoria hasta "Guardar". Lo comparten el editor y la
// pantalla de elegir ejercicios, que están en el mismo stack de /rutinas.
// ---------------------------------------------------------------------------

export type ObjetivosBorrador = Omit<EjercicioDeRutinaEntrada, "ejercicioId">;

export interface ItemBorrador {
  /** Identificador local, estable al reordenar (el mismo ejercicio puede repetirse). */
  clave: string;
  ejercicioId: string;
  grupoSuperserie: number | null;
  objetivos: ObjetivosBorrador;
  info: InfoEjercicio;
}

export interface Borrador {
  rutinaId: string | null;
  nombre: string;
  notas: string;
  items: ItemBorrador[];
}

let siguienteClave = 0;
const nuevaClave = () => `item-${++siguienteClave}`;

export const BORRADOR_VACIO: Borrador = { rutinaId: null, nombre: "", notas: "", items: [] };

export function borradorDesdeDetalle(d: DetalleRutina): Borrador {
  return {
    rutinaId: d.id,
    nombre: d.nombre,
    notas: d.notas ?? "",
    items: d.ejercicios.map((e) => ({
      clave: nuevaClave(),
      ejercicioId: e.ejercicioId,
      grupoSuperserie: e.grupoSuperserie,
      info: e.ejercicio,
      objetivos: {
        seriesObjetivo: e.seriesObjetivo,
        pesoObjetivoKg: e.pesoObjetivoKg,
        repsObjetivo: e.repsObjetivo,
        repsMin: e.repsMin,
        repsMax: e.repsMax,
        duracionObjetivoS: e.duracionObjetivoS,
        distanciaObjetivoM: e.distanciaObjetivoM,
        descansoS: e.descansoS,
        notas: e.notas,
      },
    })),
  };
}

export function itemDesdeEjercicio(e: Ejercicio): ItemBorrador {
  return {
    clave: nuevaClave(),
    ejercicioId: e.id,
    grupoSuperserie: null,
    objetivos: {},
    info: {
      id: e.id,
      nombre: e.nombre,
      tipo: e.tipo,
      musculoPrimario: e.musculoPrimario,
      musculosSecundarios: e.musculosSecundarios,
      mediaPath: e.mediaPath,
      borrado: false,
    },
  };
}

/** La rutina tal como la recibe `rutinaSchema` (sin validar todavía). */
export function rutinaDelBorrador(b: Borrador) {
  return {
    nombre: b.nombre,
    notas: b.notas,
    ejercicios: b.items.map((i) => ({ ...i.objetivos, ejercicioId: i.ejercicioId, grupoSuperserie: i.grupoSuperserie })),
  };
}

const firma = (b: Borrador) => JSON.stringify(rutinaDelBorrador(b));

interface ContextoBorrador {
  borrador: Borrador;
  /** ¿Cambió algo desde que se empezó a editar? */
  hayCambios: boolean;
  iniciar: (b: Borrador) => void;
  cambiar: (cambios: Partial<Pick<Borrador, "nombre" | "notas">>) => void;
  agregar: (ejercicios: readonly Ejercicio[]) => void;
  cambiarObjetivos: (i: number, objetivos: ObjetivosBorrador) => void;
  quitar: (i: number) => void;
  mover: (desde: number, hasta: number) => void;
  agrupar: (i: number) => void;
  desagrupar: (i: number) => void;
}

const Contexto = createContext<ContextoBorrador | null>(null);

export function BorradorRutinaProvider({ children }: { children: ReactNode }) {
  const [borrador, setBorrador] = useState<Borrador>(BORRADOR_VACIO);
  const [original, setOriginal] = useState(() => firma(BORRADOR_VACIO));

  const iniciar = useCallback((b: Borrador) => {
    setOriginal(firma(b));
    setBorrador(b);
  }, []);
  const conItems = (fn: (items: ItemBorrador[]) => ItemBorrador[]) => setBorrador((b) => ({ ...b, items: fn(b.items) }));

  const valor = useMemo<ContextoBorrador>(
    () => ({
      borrador,
      hayCambios: firma(borrador) !== original,
      iniciar,
      cambiar: (cambios) => setBorrador((b) => ({ ...b, ...cambios })),
      agregar: (ejercicios) => conItems((items) => [...items, ...ejercicios.map(itemDesdeEjercicio)]),
      cambiarObjetivos: (i, objetivos) =>
        conItems((items) => items.map((item, k) => (k === i ? { ...item, objetivos } : item))),
      quitar: (i) => conItems((items) => normalizarSuperseries(items.filter((_, k) => k !== i))),
      mover: (desde, hasta) => conItems((items) => moverEjercicio(items, desde, hasta)),
      agrupar: (i) => conItems((items) => agruparConSiguiente(items, i)),
      desagrupar: (i) => conItems((items) => quitarDeSuperserie(items, i)),
    }),
    [borrador, original, iniciar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useBorradorRutina(): ContextoBorrador {
  const valor = useContext(Contexto);
  if (!valor) throw new Error("useBorradorRutina fuera de BorradorRutinaProvider");
  return valor;
}
