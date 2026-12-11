"use server";

import { refresh } from "next/cache";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { intentar, type Respuesta } from "@/lib/invitaciones/nucleo";
import { fallo, prepararAccion, texto } from "@/lib/panel/accion";
import * as seguimiento from "@/lib/panel/seguimiento";

/**
 * Server Actions de los comentarios del entrenador (C-40, design D7). Validan con Zod en
 * `lib/panel/seguimiento`; la base decide si puede comentar (RLS) y si la cadena está activa.
 */

export interface EstadoComentario extends EstadoAccion {
  /** Código estable del error (p. ej. SIN_PERMISO: el socio dejó de compartir). */
  codigo: string | null;
}

function estado(r: Respuesta<unknown>): EstadoComentario {
  if (!r.ok) return { ...fallo(r), codigo: r.error };
  refresh();
  return { ok: true, mensaje: null, codigo: null };
}

export async function comentarAccion(_: EstadoComentario, fd: FormData): Promise<EstadoComentario> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ...p.estado, codigo: "SIN_PERMISO" };
  return estado(
    await intentar(() => seguimiento.comentar(p.base.supabase, { entrenamientoId: texto(fd, "entrenamientoId"), texto: texto(fd, "texto") })),
  );
}

export async function editarComentarioAccion(_: EstadoComentario, fd: FormData): Promise<EstadoComentario> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ...p.estado, codigo: "SIN_PERMISO" };
  return estado(
    await intentar(() => seguimiento.editarComentario(p.base.supabase, { comentarioId: texto(fd, "comentarioId"), texto: texto(fd, "texto") })),
  );
}

export async function borrarComentarioAccion(_: EstadoComentario, fd: FormData): Promise<EstadoComentario> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ...p.estado, codigo: "SIN_PERMISO" };
  return estado(await intentar(() => seguimiento.borrarComentario(p.base.supabase, texto(fd, "comentarioId"))));
}
