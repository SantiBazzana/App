import "server-only";
import { refresh } from "next/cache";
import { textos } from "@/i18n/es-AR";
import type { BaseDelEquipo } from "@/lib/panel/equipo";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import type { Respuesta } from "@/lib/invitaciones/nucleo";
import { configurarEnviador, urlDelSitio } from "@/lib/mails-config";
import { mensajeDeError } from "@/lib/plataforma/errores";
import { clienteServidor } from "@/lib/supabase/servidor";
import { crearCuentaDeEquipo } from "@/lib/supabase/servicio";
import { cargarContextoDelPanel, type ContextoDelPanel } from "./contexto";
import { permisoDeSeccion } from "./guardas";
import type { IdSeccion } from "./secciones";

/**
 * Base de las Server Actions del panel (C-36, design D3 capa 3): carga el contexto de la cadena con la
 * sesión, exige la sección y arma lo que necesitan los servicios. La base vuelve a validar todo.
 */

export type ContextoOk = Extract<ContextoDelPanel, { acceso: "ok" }>;

export type Preparada = { ok: true; ctx: ContextoOk; base: BaseDelEquipo } | { ok: false; estado: EstadoAccion };

export const texto = (fd: FormData, campo: string) => {
  const v = fd.get(campo);
  return typeof v === "string" ? v : "";
};

export async function prepararAccion(fd: FormData, seccion: IdSeccion): Promise<Preparada> {
  const supabase = await clienteServidor();
  const ctx = await cargarContextoDelPanel(supabase, texto(fd, "cadena"));
  if (!permisoDeSeccion(ctx, seccion).ok || ctx.acceso !== "ok") {
    return { ok: false, estado: { ok: false, estado: 403, mensaje: mensajeDeError("SIN_PERMISO") } };
  }
  return {
    ok: true,
    ctx,
    base: {
      supabase,
      enviador: () => configurarEnviador(process.env),
      sitioUrl: urlDelSitio(process.env),
      crearUsuario: crearCuentaDeEquipo,
    },
  };
}

/** Mensajes del panel que cambian el de plataforma (p. ej. "ya es Jefe" no aplica al equipo). */
const PROPIOS: Readonly<Record<string, string>> = { MEMBRESIA_EXISTENTE: textos.panel.equipo.yaEsta };

export function fallo(r: Extract<Respuesta<unknown>, { ok: false }>): EstadoAccion {
  if (r.detalle !== undefined) console.error(`[panel] ${r.error}: ${r.detalle}`);
  return { ok: false, estado: r.estado, mensaje: PROPIOS[r.error] ?? mensajeDeError(r.error, r.detalle) };
}

/**
 * `refrescar: false` para las acciones de un diálogo: la página se vuelve a pedir al cerrarlo, así el
 * mensaje de éxito no desaparece con la fila (p. ej. la baja de un socio en la lista de activos).
 */
export function responder<T>(
  r: Respuesta<T>,
  mensajeOk: string | ((v: T) => string) | null = null,
  opciones: { refrescar: boolean } = { refrescar: true },
): EstadoAccion {
  if (!r.ok) return fallo(r);
  if (opciones.refrescar) refresh();
  return { ok: true, mensaje: typeof mensajeOk === "function" ? mensajeOk(r.valor) : mensajeOk };
}
