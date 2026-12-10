"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { mensajeDeError } from "@/lib/plataforma/errores";
import { conVariables } from "@/lib/plataforma/formato";
import * as plataforma from "@/lib/plataforma/servicio";
import type { Respuesta } from "@/lib/plataforma/servicio";

/**
 * Server Actions del panel de plataforma (C-08). Cada una delega en `lib/plataforma/servicio`, que
 * empieza exigiendo superadmin: si no lo es, la acción responde `estado: 403` sin tocar nada (design D2).
 */

export type { EstadoAccion, EstadoRevision } from "@/lib/invitaciones/estado";
import type { EstadoAccion, EstadoRevision } from "@/lib/invitaciones/estado";

const texto = (fd: FormData, campo: string) => {
  const v = fd.get(campo);
  return typeof v === "string" ? v : "";
};

function responder<T>(r: Respuesta<T>, mensajeOk: string | null = null): EstadoAccion {
  if (!r.ok) {
    // El motivo de un tercero (p. ej. el proveedor de mails) queda en el log del servidor.
    if (r.detalle !== undefined) console.error(`[plataforma] ${r.error}: ${r.detalle}`);
    return { ok: false, estado: r.estado, mensaje: mensajeDeError(r.error, r.detalle) };
  }
  refresh();
  return { ok: true, mensaje: mensajeOk };
}

// Cadenas --------------------------------------------------------------------

export async function crearCadenaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const r = await plataforma.crearCadena(await contextoDelPedido(), {
    nombre: texto(fd, "nombre"),
    slug: texto(fd, "slug"),
    planId: texto(fd, "planId"),
  });
  if (!r.ok) return responder(r);
  redirect(`/plataforma/cadenas/${r.valor}`);
}

export async function cambiarEstadoCadenaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const estado = texto(fd, "estado") === "suspendido" ? "suspendido" : "activo";
  return responder(await plataforma.cambiarEstadoCadena(await contextoDelPedido(), texto(fd, "gimnasioId"), estado));
}

export async function cambiarModuloMaquinasAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const activo = texto(fd, "activo") === "1";
  const r = await plataforma.cambiarModuloMaquinas(await contextoDelPedido(), texto(fd, "gimnasioId"), activo);
  return responder(r, activo ? textos.plataforma.modulos.encendido : textos.plataforma.modulos.apagado);
}

export async function guardarMarcaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const ctx = await contextoDelPedido();
  const gimnasioId = texto(fd, "gimnasioId");
  const logo = fd.get("logo");
  const r = await plataforma.actualizarMarca(
    ctx,
    gimnasioId,
    { nombre: texto(fd, "nombre"), nombreApp: texto(fd, "nombreApp"), colorAcento: texto(fd, "colorAcento") },
    { archivo: logo instanceof Blob ? logo : null, quitar: texto(fd, "quitarLogo") === "1" },
  );
  if (!r.ok) return responder(r);
  const planId = texto(fd, "planId");
  if (planId && planId !== texto(fd, "planActual")) {
    const plan = await plataforma.cambiarPlan(ctx, gimnasioId, planId);
    if (!plan.ok) return responder(plan);
  }
  return responder(r, textos.plataforma.guardado);
}

// Sedes ----------------------------------------------------------------------

export async function crearSedeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  return responder(
    await plataforma.crearSede(await contextoDelPedido(), texto(fd, "gimnasioId"), {
      nombre: texto(fd, "nombre"),
      direccion: texto(fd, "direccion"),
    }),
  );
}

export async function cerrarSedeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  return responder(await plataforma.cerrarSede(await contextoDelPedido(), texto(fd, "sedeId")));
}

export async function reabrirSedeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  return responder(await plataforma.reabrirSede(await contextoDelPedido(), texto(fd, "sedeId")));
}

// Jefes ----------------------------------------------------------------------

export async function sumarJefeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const r = await plataforma.sumarJefe(await contextoDelPedido(), texto(fd, "gimnasioId"), {
    nombre: texto(fd, "nombre"),
    apellido: texto(fd, "apellido"),
    email: texto(fd, "email"),
  });
  if (!r.ok) return responder(r);
  const email = texto(fd, "email").trim().toLowerCase();
  const t = textos.plataforma.jefes;
  if (r.valor.errorMail !== undefined) console.error(`[plataforma] MAIL_RECHAZADO: ${r.valor.errorMail}`);
  const motivo = r.valor.errorMail ?? textos.plataforma.sinDetalle;
  return responder(r, conVariables(r.valor.mailEnviado ? t.sumado : t.sumadoSinMail, { email, motivo }));
}

export async function reenviarMailJefeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const r = await plataforma.reenviarMailJefe(await contextoDelPedido(), texto(fd, "gimnasioId"), texto(fd, "usuarioId"));
  return responder(r, textos.plataforma.jefes.mailReenviado);
}

export async function bajaJefeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  return responder(await plataforma.bajaJefe(await contextoDelPedido(), texto(fd, "gimnasioId"), texto(fd, "usuarioId")));
}

// Invitaciones ---------------------------------------------------------------

export async function crearInvitacionAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const gimnasioId = texto(fd, "gimnasioId");
  const r = await plataforma.crearInvitacion(await contextoDelPedido(), gimnasioId, {
    rol: texto(fd, "rol"),
    sedeId: texto(fd, "sedeId"),
    usos: texto(fd, "usos"),
    dias: texto(fd, "dias"),
  });
  if (!r.ok) return responder(r);
  redirect(`/plataforma/cadenas/${gimnasioId}/invitaciones?inv=${r.valor.id}`);
}

export async function revocarInvitacionAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  return responder(await plataforma.revocarInvitacion(await contextoDelPedido(), texto(fd, "invitacionId")));
}

// Alta masiva ----------------------------------------------------------------

/** Paso 1: el navegador manda el texto del CSV; la revisión no guarda nada. */
export async function revisarAltaAccion(_: EstadoRevision, fd: FormData): Promise<EstadoRevision> {
  const r = await plataforma.revisarAltaMasiva(await contextoDelPedido(), texto(fd, "gimnasioId"), {
    nombre: texto(fd, "nombreArchivo"),
    texto: texto(fd, "csv"),
  });
  if (!r.ok) {
    const errores: Readonly<Record<string, string>> = textos.plataforma.alta.erroresArchivo;
    return { ok: false, estado: r.estado, mensaje: errores[r.error] ?? mensajeDeError(r.error), reporte: null };
  }
  return { ok: true, mensaje: null, reporte: r.valor };
}

/** Paso 2: vuelve a validar todo en el servidor, crea el lote y manda los mails. */
export async function confirmarAltaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const gimnasioId = texto(fd, "gimnasioId");
  const r = await plataforma.confirmarAltaMasiva(await contextoDelPedido(), gimnasioId, {
    nombre: texto(fd, "nombreArchivo"),
    texto: texto(fd, "csv"),
  });
  if (!r.ok) return responder(r);
  const { loteId, enviados, sinEnviar, conError } = r.valor;
  redirect(`/plataforma/cadenas/${gimnasioId}/lotes/${loteId}?enviados=${enviados}&pendientes=${sinEnviar + conError}`);
}

export async function reenviarAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const ids = fd.getAll("id").filter((v): v is string => typeof v === "string");
  const r = await plataforma.reenviarInvitaciones(await contextoDelPedido(), texto(fd, "gimnasioId"), ids);
  if (!r.ok) return responder(r);
  return responder(r, conVariables(textos.plataforma.lote.enviados, { n: r.valor.enviados }));
}
