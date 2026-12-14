import { mesDe, periodoAnterior, resumenHistorialNutricion, semanaDe, sumarDias, type FechaISO, type MomentoComida, type PeriodoHistorial } from "@app/shared";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo, useSyncExternalStore } from "react";
import {
  borrarComidaGuardada,
  cargarComidaGuardada,
  copiarComida,
  copiarDia,
  desmarcarFavorito,
  esFavorito,
  guardarComida,
  marcarFavorito,
  renombrarComidaGuardada,
  traerComidasGuardadas,
  traerFavoritos,
  type DestinoComida,
  type RefFavorito,
} from "@/lib/comidas-guardadas";
import { hoyIso } from "@/lib/fecha";
import { traerDiasNutricion } from "@/lib/historial-nutricion";
import { useContextoEjercicios } from "./ejercicios";
import { useDiasConEntreno, useMetas } from "./metas";

/** Favoritos, comidas guardadas, copias e historial nutricional (C-53). */

const claveFavoritos = (g: string | null, u: string | null) => ["favoritos-nutricion", g, u] as const;
const claveComidas = (g: string | null, u: string | null) => ["comidas-guardadas", g, u] as const;

/** Después de cargar o copiar: el diario, los recientes y el historial se vuelven a pedir. */
function invalidarDiario(cliente: QueryClient) {
  void cliente.invalidateQueries({ queryKey: ["diario"] });
  void cliente.invalidateQueries({ queryKey: ["recientes"] });
  void cliente.invalidateQueries({ queryKey: ["dias-nutricion"] });
  void cliente.invalidateQueries({ queryKey: ["galeria-comidas"] });
  void cliente.invalidateQueries({ queryKey: ["comida-galeria"] });
}

// ---------------------------------------------------------------- favoritos

export function useFavoritos() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveFavoritos(gimnasioId, usuarioId),
    queryFn: () => traerFavoritos(gimnasioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

const idDe = (ref: RefFavorito | null) => (ref === null ? null : "alimentoId" in ref ? ref.alimentoId : ref.recetaId);

/** Si el alimento o la receta es favorito, y marcar o desmarcar. */
export function useFavorito(ref: RefFavorito | null) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  const clave = [...claveFavoritos(gimnasioId, usuarioId), "es", idDe(ref)] as const;
  const estado = useQuery({
    queryKey: clave,
    queryFn: () => esFavorito(gimnasioId!, ref!),
    enabled: !!gimnasioId && !!usuarioId && ref !== null,
  });
  const alternar = useMutation({
    mutationFn: (marcar: boolean) => (marcar ? marcarFavorito(gimnasioId!, ref!) : desmarcarFavorito(gimnasioId!, ref!)),
    onSuccess: (r, marcar) => {
      if (!r.ok) return;
      cliente.setQueryData(clave, marcar);
      void cliente.invalidateQueries({ queryKey: claveFavoritos(gimnasioId, usuarioId) });
    },
  });
  return { esFavorito: estado.data ?? false, conocido: estado.data !== undefined, alternar };
}

// ---------------------------------------------------------------- comidas guardadas

export function useComidasGuardadas() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveComidas(gimnasioId, usuarioId),
    queryFn: () => traerComidasGuardadas(gimnasioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

function useInvalidarComidas() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return () => void cliente.invalidateQueries({ queryKey: claveComidas(gimnasioId, usuarioId) });
}

export function useGuardarComida() {
  const { gimnasioId } = useContextoEjercicios();
  const invalidar = useInvalidarComidas();
  return useMutation({
    mutationFn: ({ fecha, momento, nombre }: DestinoComida & { nombre: string }) => guardarComida(gimnasioId!, fecha, momento, nombre),
    onSuccess: (r) => {
      if (r.ok) invalidar();
    },
  });
}

export function useRenombrarComidaGuardada() {
  const invalidar = useInvalidarComidas();
  return useMutation({
    mutationFn: ({ id, nombre }: { id: string; nombre: string }) => renombrarComidaGuardada(id, nombre),
    onSuccess: (r) => {
      if (r.ok) invalidar();
    },
  });
}

export function useBorrarComidaGuardada() {
  const invalidar = useInvalidarComidas();
  return useMutation({
    mutationFn: (id: string) => borrarComidaGuardada(id),
    onSuccess: (r) => {
      if (r.ok) invalidar();
    },
  });
}

export function useCargarComidaGuardada(fecha: FechaISO, momento: MomentoComida) {
  const { gimnasioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (comidaId: string) => cargarComidaGuardada(gimnasioId!, comidaId, fecha, momento),
    onSuccess: (r) => {
      if (r.ok) invalidarDiario(cliente);
    },
  });
}

// ---------------------------------------------------------------- copias

export function useCopiarComida() {
  const { gimnasioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ desde, hasta }: { desde: DestinoComida; hasta: DestinoComida }) => copiarComida(gimnasioId!, desde, hasta),
    onSuccess: (r) => {
      if (r.ok) invalidarDiario(cliente);
    },
  });
}

export function useCopiarDia() {
  const { gimnasioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ desde, hasta }: { desde: FechaISO; hasta: FechaISO }) => copiarDia(gimnasioId!, desde, hasta),
    onSuccess: (r) => {
      if (r.ok) invalidarDiario(cliente);
    },
  });
}

// ---------------------------------------------------------------- aviso en el diario

/** Aviso que queda en el diario después de cargar, copiar o guardar (mockup 3 y 10). */
export interface AvisoNutricion {
  texto: string;
  detalle: string | null;
}

let aviso: AvisoNutricion | null = null;
const oyentes = new Set<() => void>();
const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => oyentes.delete(o);
};

export function mostrarAvisoNutricion(nuevo: AvisoNutricion | null) {
  aviso = nuevo;
  oyentes.forEach((o) => o());
}

export function useAvisoNutricion(): AvisoNutricion | null {
  return useSyncExternalStore(suscribir, () => aviso);
}

// ---------------------------------------------------------------- historial (D5)

export function periodoDe(tipo: PeriodoHistorial["tipo"], fecha: FechaISO): PeriodoHistorial {
  return tipo === "semana" ? semanaDe(fecha) : mesDe(fecha);
}

export function useHistorialNutricion(periodo: PeriodoHistorial) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const hoy = hoyIso();
  const dias = useQuery({
    queryKey: ["dias-nutricion", gimnasioId, usuarioId, periodo.desde, periodo.hasta],
    queryFn: () => traerDiasNutricion(gimnasioId!, periodo.desde, periodo.hasta),
    enabled: !!gimnasioId && !!usuarioId,
  });
  const metas = useMetas();
  const fechas = useMemo(() => {
    const lista: FechaISO[] = [];
    for (let f = periodo.desde; f <= periodo.hasta && f <= hoy; f = sumarDias(f, 1)) lista.push(f);
    return lista;
  }, [periodo.desde, periodo.hasta, hoy]);
  const diasConEntreno = useDiasConEntreno(fechas);
  const resumen = useMemo(
    () => resumenHistorialNutricion({ periodo, hoy, dias: dias.data ?? [], metas: metas.data ?? [], diasConEntreno }),
    [periodo, hoy, dias.data, metas.data, diasConEntreno],
  );
  const actual = periodoDe(periodo.tipo, hoy);
  return {
    resumen,
    hoy,
    esActual: periodo.desde === actual.desde,
    anteriorAlActual: periodoAnterior(actual),
    actual,
    hayMetasDistintas: (metas.data ?? []).some((m) => m.tipoDia !== "todos"),
    cargando: (dias.isPending && dias.fetchStatus !== "idle") || (metas.isPending && metas.fetchStatus !== "idle"),
    error: !!dias.error && !dias.data,
    reintentar: () => {
      void dias.refetch();
      void metas.refetch();
    },
  };
}
