import { metaDelDia, progresoContraMeta, totalesDelDia, type FechaISO, type MomentoComida, type ProgresoDelDia, type TotalesDelDia } from "@app/shared";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  agregarAComida,
  borrarItem,
  buscarAlimentos,
  editarItem,
  quitarToma,
  sumarVaso,
  TEXTO_MINIMO,
  traerAgua,
  traerAlimento,
  traerDia,
  traerRecientes,
  type CambioItem,
  type ItemDiario,
  type ItemNuevo,
  type Resultado,
} from "@/lib/diario";
import type { MetaDeLaApp } from "@/lib/metas";
import { useContextoEjercicios } from "./ejercicios";
import { useHuboEntrenoHoy, useMetas } from "./metas";

/** Datos del diario de comidas (C-23, design D1–D8). Todo necesita conexión; leer usa la caché. */

const claveDia = (g: string | null, u: string | null, fecha: FechaISO) => ["diario", g, u, fecha] as const;
const claveAgua = (g: string | null, u: string | null, fecha: FechaISO) => ["agua", g, u, fecha] as const;
const claveRecientes = (g: string | null, u: string | null) => ["recientes", g, u] as const;

export function useDia(fecha: FechaISO) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveDia(gimnasioId, usuarioId, fecha),
    queryFn: () => traerDia(gimnasioId!, usuarioId!, fecha),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

export function useAgua(fecha: FechaISO) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveAgua(gimnasioId, usuarioId, fecha),
    queryFn: () => traerAgua(gimnasioId!, usuarioId!, fecha),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

export function useRecientes() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveRecientes(gimnasioId, usuarioId),
    queryFn: () => traerRecientes(gimnasioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

export const ESPERA_BUSQUEDA_MS = 250;

/** Busca después de una pausa al tipear; con menos de 2 letras no busca (se muestran los recientes). */
export function useBusqueda(texto: string) {
  const { gimnasioId } = useContextoEjercicios();
  const [pedido, setPedido] = useState(texto.trim());
  useEffect(() => {
    const id = setTimeout(() => setPedido(texto.trim()), ESPERA_BUSQUEDA_MS);
    return () => clearTimeout(id);
  }, [texto]);
  const activa = pedido.length >= TEXTO_MINIMO;
  const q = useQuery({
    queryKey: ["buscar-alimentos", gimnasioId, pedido],
    queryFn: () => buscarAlimentos(gimnasioId!, pedido),
    enabled: !!gimnasioId && activa,
    staleTime: 60_000,
  });
  return { ...q, activa, pedido };
}

export function useAlimento(alimentoId: string | null) {
  return useQuery({
    queryKey: ["alimento", alimentoId],
    queryFn: () => traerAlimento(alimentoId!),
    enabled: !!alimentoId,
    staleTime: 5 * 60_000,
  });
}

export interface ResumenDelDia {
  items: ItemDiario[];
  totales: TotalesDelDia;
  meta: MetaDeLaApp | null;
  progreso: ProgresoDelDia;
  huboEntreno: boolean;
  /** Si hay metas distintas para entreno y descanso (para mostrar el tipo de día). */
  metasDistintas: boolean;
  cargando: boolean;
  error: boolean;
  reintentar(): void;
}

/** Lo consumido contra la meta de ese día: de entreno si ese día hay un entrenamiento (D4). */
export function useResumenDelDia(fecha: FechaISO, ocultos: readonly string[] = []): ResumenDelDia {
  const dia = useDia(fecha);
  const metas = useMetas();
  const huboEntreno = useHuboEntrenoHoy(fecha);
  return useMemo(() => {
    const items = (dia.data ?? []).filter((i) => !ocultos.includes(i.id));
    const totales = totalesDelDia(items);
    const meta = metaDelDia(metas.data ?? [], fecha, huboEntreno);
    const cargando = (dia.isPending && dia.fetchStatus !== "idle") || (metas.isPending && metas.fetchStatus !== "idle");
    return {
      items,
      totales,
      meta,
      progreso: progresoContraMeta(totales.total, meta),
      huboEntreno,
      metasDistintas: meta !== null && meta.tipoDia !== "todos",
      cargando,
      error: (!!dia.error && !dia.data) || (!!metas.error && !metas.data),
      reintentar: () => {
        void dia.refetch();
        void metas.refetch();
      },
    };
  }, [dia, metas, fecha, huboEntreno, ocultos]);
}

export function invalidarDia(cliente: QueryClient, g: string | null, u: string | null, fecha: FechaISO) {
  void cliente.invalidateQueries({ queryKey: claveDia(g, u, fecha) });
  void cliente.invalidateQueries({ queryKey: claveRecientes(g, u) });
  void cliente.invalidateQueries({ queryKey: ["galeria-comidas"] });
  void cliente.invalidateQueries({ queryKey: ["comida-galeria"] });
}

export function useAgregar(fecha: FechaISO, momento: MomentoComida) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (item: ItemNuevo) => agregarAComida(gimnasioId!, fecha, momento, item),
    onSuccess: (r) => {
      if (r.ok) invalidarDia(cliente, gimnasioId, usuarioId, fecha);
    },
  });
}

export function useEditarItem(fecha: FechaISO) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, cambio }: { itemId: string; cambio: CambioItem }) => editarItem(itemId, cambio),
    onSuccess: (r) => {
      if (r.ok) invalidarDia(cliente, gimnasioId, usuarioId, fecha);
    },
  });
}

export function useAguaDelDia(fecha: FechaISO) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  const agua = useAgua(fecha);
  const alTerminar = (r: Resultado) => {
    if (r.ok) void cliente.invalidateQueries({ queryKey: claveAgua(gimnasioId, usuarioId, fecha) });
  };
  const sumar = useMutation({ mutationFn: () => sumarVaso(gimnasioId!, usuarioId!, fecha), onSuccess: alTerminar });
  const quitar = useMutation({
    mutationFn: async (): Promise<Resultado> => {
      const id = agua.data?.ultimaId;
      return id ? quitarToma(id) : { ok: true };
    },
    onSuccess: alTerminar,
  });
  return { agua, sumar, quitar };
}

// ---------------------------------------------------------------- borrar con deshacer (D5)

export const DESHACER_MS = 5000;

export interface BorradoPendiente {
  item: ItemDiario;
  fecha: FechaISO;
}

/**
 * El borrado espera 5 segundos antes de ir a la base; mientras tanto el ítem se oculta y "Deshacer"
 * lo cancela. Vive fuera de las pantallas porque se borra desde el detalle y el aviso sale en el diario.
 */
let pendiente: BorradoPendiente | null = null;
let temporizador: ReturnType<typeof setTimeout> | null = null;
let ejecutar: (() => Promise<void>) | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((o) => o());

async function confirmarPendiente() {
  const accion = ejecutar;
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  ejecutar = null;
  if (accion) await accion();
}

export function programarBorrado(b: BorradoPendiente, alBorrar: (r: Resultado) => void) {
  // Un segundo borrado confirma el anterior: solo se puede deshacer el último.
  void confirmarPendiente();
  pendiente = b;
  ejecutar = async () => {
    const r = await borrarItem(b.item.id);
    if (pendiente?.item.id === b.item.id) pendiente = null;
    alBorrar(r);
    avisar();
  };
  temporizador = setTimeout(() => void confirmarPendiente(), DESHACER_MS);
  avisar();
}

export function deshacerBorrado() {
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  ejecutar = null;
  pendiente = null;
  avisar();
}

/** Para los tests: deja el módulo limpio. */
export function reiniciarBorrados() {
  deshacerBorrado();
}

const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => oyentes.delete(o);
};

export function useBorradoPendiente(): BorradoPendiente | null {
  return useSyncExternalStore(suscribir, () => pendiente);
}

export function useBorrarItem(fecha: FechaISO) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return (item: ItemDiario) =>
    programarBorrado({ item, fecha }, () => {
      // Si falló (sin red), el ítem vuelve a aparecer al recargar el día.
      invalidarDia(cliente, gimnasioId, usuarioId, fecha);
    });
}
