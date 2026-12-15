import type { ItemFeed, TipoPublicacion } from "@app/shared";
import { TAMANO_FEED } from "@app/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  buscarPerfiles,
  feedSocial,
  listaSocial,
  miPerfilSocial,
  verPerfil,
  vistaPrevia,
  type Lado,
} from "@/lib/social";
import { hayRed } from "@/offline/red";
import { useContextoEjercicios } from "./ejercicios";

/** Lo social solo existe con conexión y no se guarda en el teléfono (C-46, design D9). */

export const CLAVE_SOCIAL = "social";

export class SinConexionSocial extends Error {
  constructor() {
    super("SIN_CONEXION");
    this.name = "SinConexionSocial";
  }
}

async function conRed<T>(pedir: () => Promise<T>): Promise<T> {
  if (!(await hayRed())) throw new SinConexionSocial();
  return pedir();
}

const opciones = { retry: false, networkMode: "always" as const, gcTime: 0, staleTime: 0 };

function useLectura<T>(clave: readonly unknown[], activo: boolean, pedir: (g: string) => Promise<T>) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useQuery({
    queryKey: [CLAVE_SOCIAL, usuarioId, gimnasioId, ...clave],
    queryFn: () => conRed(() => pedir(gimnasioId!)),
    enabled: activo && !!gimnasioId,
    ...opciones,
  });
}

export const useMiPerfilSocial = (activo = true) => useLectura(["mio"], activo, miPerfilSocial);
export const usePerfilSocial = (id: string) => useLectura(["perfil", id], !!id, (g) => verPerfil(g, id));
export const useListaSocial = (lado: Lado) => useLectura(["lista", lado], true, (g) => listaSocial(g, lado));
export const useBusquedaSocial = (texto: string, activa: boolean) => useLectura(["buscar", texto], activa, (g) => buscarPerfiles(g, texto));
export const useVistaPrevia = (tipo: TipoPublicacion, referencia: string | null) =>
  useLectura(["previa", tipo, referencia], !!referencia, (g) => vistaPrevia(g, tipo, referencia!));

export function useFeedSocial(activo: boolean) {
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  return useInfiniteQuery({
    queryKey: [CLAVE_SOCIAL, usuarioId, gimnasioId, "feed"],
    queryFn: ({ pageParam }) => conRed(() => feedSocial(gimnasioId!, pageParam)),
    initialPageParam: null as ItemFeed | null,
    getNextPageParam: (ultima) => (ultima.length === TAMANO_FEED ? ultima[ultima.length - 1]! : undefined),
    enabled: activo && !!gimnasioId,
    ...opciones,
  });
}

/** Cualquier cambio social vuelve a leer todo lo social. */
export function useAccionSocial<T = void>(hacer: (gimnasioId: string, dato: T) => Promise<unknown>, alTerminar?: () => void) {
  const { gimnasioId } = useContextoEjercicios();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (dato: T) => conRed(() => hacer(gimnasioId!, dato)),
    networkMode: "always",
    // Primero se sale de la pantalla: al releer, lo que se bloqueó o borró ya no está.
    onSuccess: () => {
      alTerminar?.();
      return cliente.invalidateQueries({ queryKey: [CLAVE_SOCIAL] });
    },
  });
}
