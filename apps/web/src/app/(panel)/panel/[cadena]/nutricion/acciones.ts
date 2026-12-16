"use server";

import type { TipoDeDia } from "@/lib/panel/nutricion-formato";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { intentar } from "@/lib/invitaciones/nucleo";
import { fallo, prepararAccion, responder, texto } from "@/lib/panel/accion";
import * as nutricion from "@/lib/panel/nutricion";

/**
 * Acciones de la sección Nutrición (C-55). La sección exige el rol; la base, además, que el socio haya
 * elegido a quien actúa.
 */

const t = textos.panel.nutricion;

export async function buscarAlimentosAccion(cadena: string, q: string): Promise<nutricion.AlimentoDeDieta[]> {
  const fd = new FormData();
  fd.set("cadena", cadena);
  const p = await prepararAccion(fd, "nutricion");
  if (!p.ok) return [];
  return nutricion.buscarAlimentos(p.base.supabase, p.ctx.cadena.id, q);
}

export interface PedidoDeDieta {
  cadena: string;
  socio: string;
  dieta: unknown;
  version: number;
  publicar: boolean;
}

export interface ResultadoDeDieta extends EstadoAccion {
  /** La versión que quedó guardada: el editor la manda en el paso siguiente. */
  version: number;
}

export async function guardarDietaAccion(pedido: PedidoDeDieta): Promise<ResultadoDeDieta> {
  const fd = new FormData();
  fd.set("cadena", pedido.cadena);
  const p = await prepararAccion(fd, "nutricion");
  if (!p.ok) return { ...p.estado, version: pedido.version };
  const { supabase } = p.base;
  const guardado = await intentar(() => nutricion.guardarDieta(supabase, p.ctx.cadena.id, pedido.socio, pedido.dieta, pedido.version));
  if (!guardado.ok) return { ...fallo(guardado), version: pedido.version };
  if (!pedido.publicar) return { ok: true, mensaje: t.armador.guardado, version: guardado.valor };
  const publicado = await intentar(() => nutricion.publicarDieta(supabase, p.ctx.cadena.id, pedido.socio, guardado.valor));
  if (!publicado.ok) return { ...fallo(publicado), version: guardado.valor };
  return { ok: true, mensaje: t.armador.publicada, version: guardado.valor };
}

export async function quitarDietaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "nutricion");
  if (!p.ok) return p.estado;
  const r = await intentar(() => nutricion.quitarDieta(p.base.supabase, p.ctx.cadena.id, texto(fd, "socio")));
  return responder(r, t.ficha.quitada, { refrescar: false });
}

export async function habilitarDeficitAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "nutricion");
  if (!p.ok) return p.estado;
  const habilitado = texto(fd, "habilitado") === "si";
  // La declaración es parte del acto: sin marcarla no se habilita.
  if (habilitado && texto(fd, "declaracion") !== "on") return { ok: false, estado: 400, mensaje: t.ficha.deficit.faltaDeclaracion };
  const r = await intentar(() => nutricion.habilitarDeficit(p.base.supabase, p.ctx.cadena.id, texto(fd, "socio"), habilitado));
  return responder(r, habilitado ? t.ficha.deficit.habilitado : t.ficha.deficit.quitado, { refrescar: false });
}

const numero = (fd: FormData, campo: string) => {
  const v = texto(fd, campo).trim().replace(",", ".");
  return v === "" ? Number.NaN : Number(v);
};

function metaDelFormulario(fd: FormData, tipoDia: TipoDeDia) {
  const agua = texto(fd, `${tipoDia}-agua`).trim();
  return {
    tipoDia,
    kcal: numero(fd, `${tipoDia}-kcal`),
    proteinasG: numero(fd, `${tipoDia}-proteinas`),
    carbohidratosG: numero(fd, `${tipoDia}-carbohidratos`),
    grasasG: numero(fd, `${tipoDia}-grasas`),
    aguaMl: agua === "" ? null : Number(agua),
  };
}

export async function guardarMetasAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "nutricion");
  if (!p.ok) return p.estado;
  const tipos: TipoDeDia[] = texto(fd, "modo") === "separado" ? ["entreno", "descanso"] : ["todos"];
  const config = { objetivo: texto(fd, "objetivo"), metas: tipos.map((x) => metaDelFormulario(fd, x)) };
  const r = await intentar(() => nutricion.guardarMetas(p.base.supabase, p.ctx.cadena.id, texto(fd, "socio"), config));
  return responder(r, t.ficha.metasGuardadas, { refrescar: false });
}
