import {
  feedSchema,
  listaPerfilesSchema,
  perfilAjenoSchema,
  perfilPropioSchema,
  resultadosBusquedaSchema,
  TEXTO_PERFIL_SOCIAL,
  vistaPreviaSchema,
  type ItemFeed,
  type TipoPublicacion,
} from "@app/shared";
import { t, type ClaveTexto } from "@/i18n/t";
import { supabase } from "./supabase";

/**
 * Funciones sociales en la app (C-46, design D9). Quién ve qué lo decide la base; acá solo se llaman
 * las RPC y se valida lo que devuelven. Nada de esto se guarda en el teléfono.
 */

async function pedir<T>(llamada: PromiseLike<{ data: unknown; error: unknown }>, validar: (datos: unknown) => T): Promise<T> {
  const { data, error } = await llamada;
  if (error) throw error;
  return validar(data);
}

const nada = () => undefined;

export const miPerfilSocial = (g: string) => pedir(supabase.rpc("mi_perfil_social", { p_gimnasio: g }), (d) => perfilPropioSchema.parse(d));

export const activarSocial = (g: string, alias: string) =>
  pedir(supabase.rpc("activar_perfil_social", { p_gimnasio: g, p_alias: alias, p_version: TEXTO_PERFIL_SOCIAL.version }), nada);

export const cambiarAlias = (g: string, alias: string) => pedir(supabase.rpc("cambiar_alias_social", { p_gimnasio: g, p_alias: alias }), nada);

export const buscarPerfiles = (g: string, texto: string) =>
  pedir(supabase.rpc("buscar_perfiles_sociales", { p_gimnasio: g, p_texto: texto }), (d) => resultadosBusquedaSchema.parse(d));

export const verPerfil = (g: string, perfilId: string) =>
  pedir(supabase.rpc("ver_perfil_social", { p_gimnasio: g, p_perfil: perfilId }), (d) => perfilAjenoSchema.parse(d));

export type AccionSobrePerfil =
  | "seguir_social"
  | "dejar_de_seguir_social"
  | "quitar_seguidor_social"
  | "bloquear_social"
  | "desbloquear_social";

export const accionSobrePerfil = (g: string, accion: AccionSobrePerfil, perfilId: string) =>
  pedir(supabase.rpc(accion, { p_gimnasio: g, p_perfil: perfilId }), nada);

export type Lado = "seguidores" | "seguidos" | "bloqueados";

export const listaSocial = (g: string, lado: Lado) =>
  pedir(
    lado === "bloqueados"
      ? supabase.rpc("listar_bloqueados_social", { p_gimnasio: g })
      : supabase.rpc("listar_seguimiento_social", { p_gimnasio: g, p_lado: lado }),
    (d) => listaPerfilesSchema.parse(d),
  );

export const feedSocial = (g: string, desde: ItemFeed | null) =>
  pedir(
    supabase.rpc("feed_social", { p_gimnasio: g, p_antes: desde?.creadoEn, p_antes_id: desde?.id }),
    (d) => feedSchema.parse(d),
  );

export const vistaPrevia = (g: string, tipo: TipoPublicacion, referencia: string) =>
  pedir(supabase.rpc("vista_previa_publicacion", { p_gimnasio: g, p_tipo: tipo, p_referencia: referencia }), (d) => vistaPreviaSchema.parse(d));

export const publicar = (g: string, tipo: TipoPublicacion, referencia: string) =>
  pedir(supabase.rpc("publicar_social", { p_gimnasio: g, p_tipo: tipo, p_referencia: referencia }), nada);

export const borrarPublicacion = (id: string) => pedir(supabase.rpc("borrar_publicacion_social", { p_id: id }), nada);

const ERRORES: Record<string, ClaveTexto> = {
  ALIAS_EN_USO: "social.errorAliasEnUso",
  DATOS_INVALIDOS: "social.errorAliasInvalido",
  NO_DISPONIBLE: "social.errorNoDisponible",
  NO_ENCONTRADO: "social.errorNoEncontrado",
  REQUIERE_AUTORIZACION_TUTOR: "social.menorTexto",
  FALTA_FECHA_NACIMIENTO: "social.errorFaltaFecha",
  SIN_PERFIL_SOCIAL: "social.errorSinPerfil",
};

export function textoDeErrorSocial(e: unknown): string {
  const codigo = e && typeof e === "object" && "message" in e ? String(e.message) : "";
  return t(ERRORES[codigo] ?? "social.errorAccion");
}
