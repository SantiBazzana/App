"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { AvanceBorrado } from "@app/shared";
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
    ia: texto(fd, "ia") === "1",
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

export async function cambiarIaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const activo = texto(fd, "activo") === "1";
  const r = await plataforma.cambiarIa(await contextoDelPedido(), texto(fd, "gimnasioId"), activo);
  return responder(r, activo ? textos.plataforma.ia.encendida : textos.plataforma.ia.apagada);
}

export async function darDeBajaCadenaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const r = await plataforma.darDeBajaCadena(await contextoDelPedido(), texto(fd, "gimnasioId"), texto(fd, "confirmacion"));
  return responder(r, textos.plataforma.baja.hecha);
}

export async function reactivarCadenaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  return responder(await plataforma.reactivarCadena(await contextoDelPedido(), texto(fd, "gimnasioId")), textos.plataforma.baja.reactivada);
}

export async function iniciarBorradoAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const r = await plataforma.iniciarBorrado(await contextoDelPedido(), texto(fd, "gimnasioId"), texto(fd, "confirmacion"));
  return responder(r);
}

export type PasoDeBorrado = { ok: true; avance: AvanceBorrado } | { ok: false; mensaje: string };

/** Una tanda del borrado (C-54). No refresca la página: el avance lo dibuja quien la llama. */
export async function pasoDeBorradoAccion(gimnasioId: string): Promise<PasoDeBorrado> {
  const r = await plataforma.pasoDeBorrado(await contextoDelPedido(), gimnasioId);
  return r.ok ? { ok: true, avance: r.valor } : { ok: false, mensaje: mensajeDeError(r.error, r.detalle) };
}

export type EstadoExportacion = EstadoAccion & { exportacion?: plataforma.ExportacionDeCadena };

export async function exportarCadenaAccion(_: EstadoExportacion, fd: FormData): Promise<EstadoExportacion> {
  const r = await plataforma.exportarCadena(await contextoDelPedido(), texto(fd, "gimnasioId"));
  if (!r.ok) return { ok: false, estado: r.estado, mensaje: mensajeDeError(r.error, r.detalle) };
  return { ok: true, mensaje: null, exportacion: r.valor };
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

// Catálogo global (C-44) ------------------------------------------------------

const lista = (fd: FormData, campo: string) => fd.getAll(campo).filter((v): v is string => typeof v === "string" && v !== "");

export async function guardarEjercicioGlobalAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const id = texto(fd, "id") || null;
  const r = await plataforma.guardarEjercicioGlobal(await contextoDelPedido(), id, {
    nombre: texto(fd, "nombre"),
    equipamiento: texto(fd, "equipamiento"),
    musculoPrimario: texto(fd, "musculoPrimario"),
    musculosSecundarios: lista(fd, "musculosSecundarios"),
    tipo: texto(fd, "tipo"),
    instrucciones: texto(fd, "instrucciones"),
    erroresComunes: texto(fd, "erroresComunes"),
  });
  if (!r.ok) return responder(r);
  redirect("/plataforma/ejercicios");
}

export async function borrarEjercicioGlobalAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const r = await plataforma.borrarEjercicioGlobal(await contextoDelPedido(), texto(fd, "id"));
  if (!r.ok) return responder(r);
  redirect("/plataforma/ejercicios");
}

/** Las porciones llegan como pares `porcionNombre` / `porcionGramos` en el mismo orden. */
function porciones(fd: FormData) {
  const nombres = fd.getAll("porcionNombre");
  const gramos = fd.getAll("porcionGramos");
  return nombres
    .map((n, i) => ({ nombre: typeof n === "string" ? n : "", gramos: typeof gramos[i] === "string" ? gramos[i] : "" }))
    .filter((p) => p.nombre.trim() !== "" || String(p.gramos).trim() !== "");
}

export async function guardarAlimentoGlobalAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const id = texto(fd, "id") || null;
  const ctx = await contextoDelPedido();
  const r = await plataforma.guardarAlimentoGlobal(ctx, id, {
    nombre: texto(fd, "nombre"),
    marca: texto(fd, "marca"),
    categoria: texto(fd, "categoria"),
    kcal: texto(fd, "kcal"),
    proteinas: texto(fd, "proteinas"),
    carbohidratos: texto(fd, "carbohidratos"),
    grasas: texto(fd, "grasas"),
    fibra: texto(fd, "fibra"),
    azucares: texto(fd, "azucares"),
    sodioMg: texto(fd, "sodioMg"),
    codigoBarras: texto(fd, "codigoBarras"),
    sinonimos: texto(fd, "sinonimos")
      .split(",")
      .map((v) => v.trim())
      .filter((v) => v !== ""),
    porciones: porciones(fd),
  });
  if (!r.ok) return responder(r);
  if (texto(fd, "verificado") === "1") {
    const v = await plataforma.verificarAlimentoGlobal(ctx, r.valor, true);
    if (!v.ok) return responder(v);
  } else if (id && texto(fd, "verificadoActual") === "1") {
    const v = await plataforma.verificarAlimentoGlobal(ctx, id, false);
    if (!v.ok) return responder(v);
  }
  redirect("/plataforma/alimentos");
}

export async function borrarAlimentoGlobalAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const r = await plataforma.borrarAlimentoGlobal(await contextoDelPedido(), texto(fd, "id"));
  if (!r.ok) return responder(r);
  redirect("/plataforma/alimentos");
}
