import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  buscarRecetas,
  darDeBajaAlimento,
  darDeBajaReceta,
  guardarAlimentoPropio,
  guardarReceta,
  traerAlimentoPropio,
  traerMisAlimentos,
  traerReceta,
  type AlimentoParaGuardar,
  type RecetaParaGuardar,
} from "@/lib/propios";
import type { Resultado } from "@/lib/diario";
import { useContextoEjercicios } from "./ejercicios";

/** Alimentos y recetas propios (C-24, D1–D6). Todo necesita conexión; leer usa la caché. */

const claveAlimentos = (g: string | null, u: string | null) => ["mis-alimentos", g, u] as const;
const claveRecetas = (g: string | null, u: string | null) => ["mis-recetas", g, u] as const;

export function useMisAlimentos() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveAlimentos(gimnasioId, usuarioId),
    queryFn: () => traerMisAlimentos(gimnasioId!, usuarioId!),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

/** Todas las recetas propias no borradas, por nombre. */
export function useMisRecetas() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: claveRecetas(gimnasioId, usuarioId),
    queryFn: () => buscarRecetas(gimnasioId!, ""),
    enabled: !!gimnasioId && !!usuarioId,
  });
}

/** Recetas que coinciden con lo buscado en Agregar (D4); `pedido` ya viene con la pausa de useBusqueda. */
export function useBusquedaRecetas(pedido: string, activa: boolean) {
  const { gimnasioId } = useContextoEjercicios();
  return useQuery({
    queryKey: ["buscar-recetas", gimnasioId, pedido],
    queryFn: () => buscarRecetas(gimnasioId!, pedido),
    enabled: !!gimnasioId && activa,
    staleTime: 60_000,
  });
}

export function useAlimentoPropio(id: string | null) {
  return useQuery({ queryKey: ["alimento-propio", id], queryFn: () => traerAlimentoPropio(id!), enabled: !!id });
}

export function useReceta(id: string | null) {
  return useQuery({ queryKey: ["receta", id], queryFn: () => traerReceta(id!), enabled: !!id });
}

/** Después de guardar o dar de baja: listas, búsquedas, detalles y recientes. */
function invalidar(cliente: QueryClient) {
  for (const clave of ["mis-alimentos", "mis-recetas", "buscar-alimentos", "buscar-recetas", "alimento", "alimento-propio", "receta", "recientes"]) {
    void cliente.invalidateQueries({ queryKey: [clave] });
  }
}

export function useGuardarAlimento() {
  const { gimnasioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (a: AlimentoParaGuardar) => guardarAlimentoPropio(gimnasioId!, a),
    onSuccess: (r) => {
      if (r.ok) invalidar(cliente);
    },
  });
}

export function useGuardarReceta() {
  const { gimnasioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (r: RecetaParaGuardar) => guardarReceta(gimnasioId!, r),
    onSuccess: (r) => {
      if (r.ok) invalidar(cliente);
    },
  });
}

export function useDarDeBaja() {
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: ({ tipo, id }: { tipo: "alimento" | "receta"; id: string }): Promise<Resultado> =>
      tipo === "alimento" ? darDeBajaAlimento(id) : darDeBajaReceta(id),
    onSuccess: (r) => {
      if (r.ok) invalidar(cliente);
    },
  });
}
