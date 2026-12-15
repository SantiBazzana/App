import { useQuery, useQueryClient } from "@tanstack/react-query";
import { traerCuerpo, urlsDeFotosProgreso, type DatosCuerpo } from "@/lib/cuerpo";
import { useContextoEjercicios } from "./ejercicios";

/** Datos de Cuerpo (C-34). Las claves incluyen persona y cadena; solo se piden con el consentimiento vigente. */

export const claveCuerpo = (gimnasioId: string | null, usuarioId: string | null) => ["cuerpo", gimnasioId, usuarioId] as const;

export function useCuerpo(habilitado: boolean) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery<DatosCuerpo>({
    queryKey: claveCuerpo(gimnasioId, usuarioId),
    queryFn: () => traerCuerpo(gimnasioId!, usuarioId!),
    enabled: habilitado && !!gimnasioId && !!usuarioId,
  });
}

/** Después de escribir, vuelve a leer todo (es poco volumen). */
export function useInvalidarCuerpo() {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return () => cliente.invalidateQueries({ queryKey: claveCuerpo(gimnasioId, usuarioId) });
}

export function useUrlsDeFotosProgreso(rutas: readonly string[]) {
  return useQuery({
    queryKey: ["url-fotos-progreso", [...rutas].sort()],
    queryFn: () => urlsDeFotosProgreso(rutas),
    enabled: rutas.length > 0,
    staleTime: 8 * 60_000,
  });
}
