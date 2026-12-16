"use server";

import { calcularEdad, equipamientoSchema, tipoDesafioSchema, type ErroresDesafio } from "@app/shared";
import { redirect } from "next/navigation";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion, EstadoRevision } from "@/lib/invitaciones/estado";
import * as nucleo from "@/lib/invitaciones/nucleo";
import { intentar, urlDeInvitacion } from "@/lib/invitaciones/nucleo";
import { fallo, prepararAccion, responder, texto } from "@/lib/panel/accion";
import * as avisos from "@/lib/panel/avisos";
import * as biblioteca from "@/lib/panel/biblioteca";
import * as desafios from "@/lib/panel/desafios";
import * as equipo from "@/lib/panel/equipo";
import * as marca from "@/lib/panel/marca-servicio";
import * as metricas from "@/lib/panel/metricas";
import * as rutinas from "@/lib/panel/rutinas";
import * as sedes from "@/lib/panel/sedes";
import * as socios from "@/lib/panel/socios";
import * as tutor from "@/lib/panel/tutor";
import { conVariables, fechaCorta } from "@/lib/plataforma/formato";
import { mensajeDeError } from "@/lib/plataforma/errores";
import { qrSvg } from "@/lib/plataforma/qr";

/**
 * Server Actions del panel del gimnasio (C-36 a C-39). Cada una exige la sección con `prepararAccion` y
 * delega en `lib/panel/*`; la base vuelve a validar el alcance en cada RPC (design D3).
 */

const ts = textos.panel.socios;
const te = textos.panel.equipo;
const tsd = textos.panel.sedes;
/** Las acciones de un diálogo no refrescan: lo hace el diálogo al cerrarse. */
const EN_DIALOGO = { refrescar: false } as const;

/** Sedes activas donde quien actúa puede invitar (jefe: todas; admin: las suyas). */
async function alcanceDeInvitar(supabase: nucleo.Supabase, gimnasioId: string): Promise<string[]> {
  return (await sedes.listarSedes(supabase, gimnasioId)).filter((s) => s.editable && s.estado === "activa").map((s) => s.id);
}

// Socios ---------------------------------------------------------------------

export async function invitarPorEmailAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return p.estado;
  const email = texto(fd, "email").trim();
  const r = await intentar(() =>
    socios.invitarPorEmail(p.base, p.ctx.cadena.id, { nombre: texto(fd, "nombre"), email, sedeId: texto(fd, "sedeId") }),
  );
  return responder(r, (v) => (v.enviados > 0 ? ts.invitarDialogo.mandada(email.toLowerCase()) : ts.invitarDialogo.sinMandar), EN_DIALOGO);
}

export interface EstadoEnlace extends EstadoAccion {
  enlace: { url: string; codigo: string; vence: string; sede: string; qr: string } | null;
}

export async function crearEnlaceAccion(_: EstadoEnlace, fd: FormData): Promise<EstadoEnlace> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ...p.estado, enlace: null };
  const sedeId = texto(fd, "sedeId");
  const r = await intentar(() => socios.crearEnlace(p.base, p.ctx.cadena.id, sedeId));
  if (!r.ok) return { ...fallo(r), enlace: null };
  const sede = (await sedes.listarSedes(p.base.supabase, p.ctx.cadena.id)).find((s) => s.id === sedeId)?.nombre ?? "";
  return {
    ok: true,
    mensaje: null,
    enlace: { url: r.valor.url, codigo: r.valor.codigo, vence: fechaCorta(r.valor.venceEn), sede, qr: await qrSvg(r.valor.url) },
  };
}

// Autorización del tutor (C-52) -----------------------------------------------

export interface EstadoCodigoTutor extends EstadoAccion {
  /** Lo que ve la recepción: solo lo necesario para saber a quién está autorizando el tutor. */
  socio: { nombre: string; nacimiento: string; edad: number; sedes: string } | null;
  codigo: string;
}

const hoyEnArgentina = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

export async function verCodigoTutorAccion(_: EstadoCodigoTutor, fd: FormData): Promise<EstadoCodigoTutor> {
  const codigo = texto(fd, "codigo").replace(/[\s-]/g, "").toUpperCase();
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ...p.estado, socio: null, codigo };
  const r = await tutor.verCodigo(p.base.supabase, p.ctx.cadena.id, codigo);
  if (!r.ok) return { ...fallo(r), socio: null, codigo };
  const s = r.valor;
  return {
    ok: null,
    mensaje: null,
    codigo,
    socio: {
      nombre: socios.nombreCompleto(s.nombre, s.apellido, s.nombre),
      nacimiento: s.fechaNacimiento.split("-").reverse().join("/"),
      edad: calcularEdad(s.fechaNacimiento, hoyEnArgentina()),
      sedes: s.sedes.join(", "),
    },
  };
}

export async function confirmarCodigoTutorAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return p.estado;
  const firma = { nombre: texto(fd, "nombre"), vinculo: texto(fd, "vinculo"), declara: texto(fd, "declara") === "on" };
  const r = await tutor.confirmarCodigo(p.base.supabase, p.ctx.cadena.id, texto(fd, "codigo"), firma);
  return responder(r, textos.panel.socios.tutor.registrada, EN_DIALOGO);
}

export async function revocarTutorAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return p.estado;
  const r = await tutor.revocarDesdeElPanel(p.base.supabase, p.ctx.cadena.id, texto(fd, "usuarioId"));
  return responder(r, textos.panel.socios.tutor.revocada, EN_DIALOGO);
}

export async function darDeBajaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return p.estado;
  return responder(await intentar(() => socios.darDeBaja(p.base.supabase, texto(fd, "membresiaId"))), ts.baja.hecho, EN_DIALOGO);
}

export async function volverAInvitarAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  return invitarPorEmailAccion(_, fd);
}

export async function reenviarInvitacionAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return p.estado;
  const ids = fd.getAll("id").filter((v): v is string => typeof v === "string");
  const r = await intentar(() => nucleo.reenviar(p.base, p.ctx.cadena.id, ids));
  if (!r.ok) return fallo(r);
  if (r.valor.enviados === 0) return { ok: false, estado: 409, mensaje: mensajeDeError("INVITACION_NO_ENVIABLE") };
  return responder(r, conVariables(textos.plataforma.lote.enviados, { n: r.valor.enviados }));
}

export async function revocarInvitacionAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return p.estado;
  return responder(await intentar(() => socios.revocar(p.base.supabase, texto(fd, "id"))), ts.invitaciones.revocada);
}

export async function revisarAltaPanelAccion(_: EstadoRevision, fd: FormData): Promise<EstadoRevision> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ...p.estado, reporte: null };
  const r = await intentar(async () =>
    nucleo.revisarAlta(
      p.base.supabase,
      p.ctx.cadena.id,
      { nombre: texto(fd, "nombreArchivo"), texto: texto(fd, "csv") },
      await alcanceDeInvitar(p.base.supabase, p.ctx.cadena.id),
    ),
  );
  if (!r.ok) {
    const errores: Readonly<Record<string, string>> = textos.plataforma.alta.erroresArchivo;
    return { ok: false, estado: r.estado, mensaje: errores[r.error] ?? mensajeDeError(r.error), reporte: null };
  }
  return { ok: true, mensaje: null, reporte: r.valor };
}

export async function confirmarAltaPanelAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return p.estado;
  const r = await intentar(async () =>
    nucleo.confirmarAlta(
      p.base,
      p.ctx.cadena.id,
      { nombre: texto(fd, "nombreArchivo"), texto: texto(fd, "csv") },
      await alcanceDeInvitar(p.base.supabase, p.ctx.cadena.id),
    ),
  );
  if (!r.ok) return fallo(r);
  redirect(`/panel/${p.ctx.cadena.slug}/socios/lotes/${r.valor.loteId}`);
}

// Código de mostrador (design D6) ---------------------------------------------

export interface EstadoMostrador extends EstadoAccion {
  codigo: { id: string; codigo: string; sedeId: string; venceEn: string; usos: number; qr: string } | null;
}

export async function abrirMostradorAccion(_: EstadoMostrador, fd: FormData): Promise<EstadoMostrador> {
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ...p.estado, codigo: null };
  const r = await intentar(() => socios.abrirMostrador(p.base.supabase, texto(fd, "sedeId")));
  if (!r.ok) return { ...fallo(r), codigo: null };
  return { ok: true, mensaje: null, codigo: { ...r.valor, qr: await qrSvg(urlDeInvitacion(p.base.sitioUrl, r.valor.codigo)) } };
}

/** Lo llama la pestaña abierta: renueva el vencimiento si corresponde y devuelve los usos. */
export async function seguirMostradorAccion(
  cadena: string,
  id: string,
  renovar: boolean,
): Promise<{ ok: true; venceEn: string; usos: number } | { ok: false; mensaje: string }> {
  const fd = new FormData();
  fd.set("cadena", cadena);
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ok: false, mensaje: p.estado.mensaje ?? "" };
  const r = await intentar(async () => {
    if (renovar) await socios.renovarMostrador(p.base.supabase, id);
    return socios.estadoDelMostrador(p.base.supabase, id);
  });
  if (!r.ok) return { ok: false, mensaje: fallo(r).mensaje ?? "" };
  if (!r.valor) return { ok: false, mensaje: ts.mostrador.vencido };
  return { ok: true, venceEn: r.valor.venceEn, usos: r.valor.usos };
}

export async function cerrarMostradorAccion(cadena: string, id: string): Promise<{ ok: boolean; mensaje: string }> {
  const fd = new FormData();
  fd.set("cadena", cadena);
  const p = await prepararAccion(fd, "socios");
  if (!p.ok) return { ok: false, mensaje: p.estado.mensaje ?? "" };
  const r = await intentar(() => socios.cerrarMostrador(p.base.supabase, id));
  return r.ok ? { ok: true, mensaje: ts.mostrador.cerrado } : { ok: false, mensaje: fallo(r).mensaje ?? "" };
}

// Equipo (design D7) ----------------------------------------------------------

export async function sumarAlEquipoAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "equipo");
  if (!p.ok) return p.estado;
  const email = texto(fd, "email").trim().toLowerCase();
  const r = await intentar(() =>
    equipo.sumarAlEquipo(p.base, p.ctx.cadena.id, { nombre: texto(fd, "nombre"), email, rol: texto(fd, "rol"), sedeId: texto(fd, "sedeId") }),
  );
  return responder(r, te.dialogo.hecho(email), EN_DIALOGO);
}

const rolSumable = (v: string): equipo.RolSumable => (v === "admin_sede" || v === "nutricionista" ? v : "entrenador");

export async function agregarSedeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "equipo");
  if (!p.ok) return p.estado;
  const r = await intentar(() => equipo.sumarASede(p.base.supabase, rolSumable(texto(fd, "rol")), texto(fd, "usuarioId"), texto(fd, "sedeId")));
  return responder(r, te.sumada, EN_DIALOGO);
}

export async function quitarSedeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "equipo");
  if (!p.ok) return p.estado;
  const r = await intentar(() => equipo.quitarDeSede(p.base.supabase, rolSumable(texto(fd, "rol")), texto(fd, "usuarioId"), texto(fd, "sedeId")));
  return responder(r, te.quitada, EN_DIALOGO);
}

export async function reenviarMailEquipoAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "equipo");
  if (!p.ok) return p.estado;
  const r = await intentar(async () => {
    const persona = await equipo.personaDelEquipo(p.base.supabase, p.ctx.cadena.id, texto(fd, "usuarioId"));
    // El admin de sede gestiona entrenadores y nutricionistas (D7, C-55); los jefes no tienen acciones.
    const esJefe = p.ctx.sedes === "todas" || p.ctx.roles.includes("jefe_admin");
    if (!persona || (persona.rol === "admin_sede" && !esJefe)) throw nucleo.error("SIN_PERMISO");
    await equipo.reenviarAviso(p.base, p.ctx.cadena.id, persona);
  });
  return responder(r, te.mailReenviado);
}

// Sedes (design D8) -----------------------------------------------------------

const datosDeSede = (fd: FormData) => ({ nombre: texto(fd, "nombre"), direccion: texto(fd, "direccion"), zonaHoraria: texto(fd, "zonaHoraria") });

export async function guardarSedeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "sedes");
  if (!p.ok) return p.estado;
  const sedeId = texto(fd, "sedeId");
  if (sedeId) return responder(await intentar(() => sedes.editarSede(p.base.supabase, p.ctx.cadena.id, sedeId, datosDeSede(fd))), tsd.guardada, EN_DIALOGO);
  return responder(await intentar(() => sedes.crearSede(p.base.supabase, p.ctx.cadena.id, datosDeSede(fd))), tsd.creada, EN_DIALOGO);
}

export async function cerrarSedeAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "sedes");
  if (!p.ok) return p.estado;
  return responder(await intentar(() => sedes.cerrarSede(p.base.supabase, texto(fd, "sedeId"))), tsd.cerrada_ok, EN_DIALOGO);
}

// Marca (C-37) ------------------------------------------------------------------

export async function guardarMarcaPanelAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "marca");
  if (!p.ok) return p.estado;
  const archivo = fd.get("logo");
  const r = await marca.guardarMarca(p.base.supabase, p.ctx.cadena.id, texto(fd, "colorAcento"), {
    archivo: archivo instanceof Blob && archivo.size > 0 ? archivo : null,
    quitar: texto(fd, "quitarLogo") === "1",
  });
  return responder(r, textos.panel.marca.guardada);
}

// Biblioteca (C-38) -------------------------------------------------------------

const tb = textos.panel.biblioteca;
const todos = (fd: FormData, campo: string) => fd.getAll(campo).filter((v): v is string => typeof v === "string" && v !== "");

export async function guardarEjercicioAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "biblioteca");
  if (!p.ok) return p.estado;
  const r = await intentar(() =>
    biblioteca.guardarEjercicio(p.base.supabase, p.ctx.cadena.id, texto(fd, "ejercicioId") || null, {
      nombre: texto(fd, "nombre"),
      equipamiento: texto(fd, "equipamiento"),
      musculoPrimario: texto(fd, "musculoPrimario"),
      musculosSecundarios: todos(fd, "secundario"),
      tipo: texto(fd, "tipo"),
      instrucciones: texto(fd, "instrucciones"),
      erroresComunes: texto(fd, "erroresComunes"),
    }),
  );
  return responder(r, tb.ejercicio.guardado, EN_DIALOGO);
}

export async function borrarEjercicioAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "biblioteca");
  if (!p.ok) return p.estado;
  const r = await intentar(() => biblioteca.borrarEjercicio(p.base.supabase, p.ctx.cadena.id, texto(fd, "ejercicioId")));
  return responder(r, tb.ejercicio.borrado, EN_DIALOGO);
}

export async function guardarMaquinaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "biblioteca");
  if (!p.ok) return p.estado;
  const foto = fd.get("foto");
  const r = await intentar(() =>
    biblioteca.guardarMaquina(
      p.base.supabase,
      p.ctx.cadena.id,
      texto(fd, "maquinaId") || null,
      { nombre: texto(fd, "nombre"), sedeId: texto(fd, "sedeId"), ubicacion: texto(fd, "ubicacion"), ejercicios: todos(fd, "ejercicio") },
      { archivo: foto instanceof Blob && foto.size > 0 ? foto : null, quitar: texto(fd, "quitarFoto") === "1" },
    ),
  );
  return responder(r, tb.maquina.guardado, EN_DIALOGO);
}

export async function borrarMaquinaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "biblioteca");
  if (!p.ok) return p.estado;
  const r = await intentar(() => biblioteca.borrarMaquina(p.base.supabase, p.ctx.cadena.id, texto(fd, "maquinaId")));
  return responder(r, tb.maquina.borrada, EN_DIALOGO);
}

/** Sugerencias del buscador de ejercicios del diálogo de una máquina. */
export async function sugerirEjerciciosAccion(cadena: string, busqueda: string): Promise<biblioteca.EjercicioChico[]> {
  const fd = new FormData();
  fd.set("cadena", cadena);
  const p = await prepararAccion(fd, "biblioteca");
  if (!p.ok) return [];
  const r = await intentar(() => biblioteca.sugerirEjercicios(p.base.supabase, p.ctx.cadena.id, busqueda));
  return r.ok ? r.valor : [];
}

// Rutinas (C-39) ----------------------------------------------------------------

const tr = textos.panel.rutinas;
const rutaDeRutinas = (slug: string) => `/panel/${slug}/rutinas`;

/** JSON de los ejercicios del editor; si no parsea, Zod lo rechaza como EJERCICIOS_INVALIDOS. */
function ejerciciosDelFormulario(fd: FormData): unknown {
  try {
    return JSON.parse(texto(fd, "ejercicios") || "[]");
  } catch {
    return null;
  }
}

/** El tipo pedido, si quien actúa puede crearlo (design D6); si no, SIN_PERMISO antes de llamar a la base. */
function tipoPermitido(fd: FormData, roles: Parameters<typeof rutinas.puedeCrear>[1]): rutinas.TipoEditable {
  const tipo = rutinas.tipoEditableSchema.safeParse(texto(fd, "tipo"));
  if (!tipo.success) throw nucleo.error("DATOS_INVALIDOS");
  if (!rutinas.puedeCrear(tipo.data, roles)) throw nucleo.error("SIN_PERMISO");
  return tipo.data;
}

/** Crea o edita (`rutinaId`) y lleva al detalle de la rutina guardada. */
export async function guardarRutinaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "rutinas");
  if (!p.ok) return p.estado;
  const r = await intentar(() =>
    rutinas.guardarRutina(p.base.supabase, p.ctx.cadena.id, texto(fd, "rutinaId") || null, tipoPermitido(fd, p.ctx.roles), {
      nombre: texto(fd, "nombre"),
      notas: texto(fd, "notas"),
      ejercicios: ejerciciosDelFormulario(fd),
    }),
  );
  if (!r.ok) return fallo(r);
  redirect(`${rutaDeRutinas(p.ctx.cadena.slug)}/${r.valor}`);
}

/** Duplica con el tipo elegido (design D8) y lleva al detalle de la copia. */
export async function duplicarRutinaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "rutinas");
  if (!p.ok) return p.estado;
  const r = await intentar(() =>
    rutinas.duplicarRutina(p.base.supabase, p.ctx.cadena.id, texto(fd, "rutinaId"), tipoPermitido(fd, p.ctx.roles), texto(fd, "nombre")),
  );
  if (!r.ok) return fallo(r);
  redirect(`${rutaDeRutinas(p.ctx.cadena.slug)}/${r.valor}`);
}

/** Desde el detalle (`volverALista`), vuelve a la lista; desde una tarjeta, refresca al cerrar el diálogo. */
export async function borrarRutinaAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "rutinas");
  if (!p.ok) return p.estado;
  const r = await intentar(() => rutinas.borrarRutina(p.base.supabase, texto(fd, "rutinaId")));
  if (r.ok && texto(fd, "volverALista") === "1") redirect(rutaDeRutinas(p.ctx.cadena.slug));
  return responder(r, tr.borrada, EN_DIALOGO);
}

export interface EstadoAsignar extends EstadoAccion {
  /** El socio que frenó la asignación (todo o nada), para marcarlo en la lista. */
  socioConError: string | null;
  /** true: ya la tenía asignada (YA_ASIGNADA); false: no se le puede asignar (SOCIO_NO_ASIGNABLE). */
  yaAsignada: boolean;
}

/**
 * Asigna a los socios elegidos (todo o nada) y lleva a "Mis asignaciones". Si un socio la frena, el
 * mensaje lo nombra: la base devuelve su id y acá se busca su nombre entre los socios del entrenador.
 */
export async function asignarRutinaAccion(_: EstadoAsignar, fd: FormData): Promise<EstadoAsignar> {
  const p = await prepararAccion(fd, "rutinas");
  if (!p.ok) return { ...p.estado, socioConError: null, yaAsignada: false };
  if (!rutinas.puedeAsignar(p.ctx.roles)) return { ok: false, estado: 403, mensaje: mensajeDeError("SIN_PERMISO"), socioConError: null, yaAsignada: false };
  const r = await intentar(() => rutinas.asignarRutina(p.base.supabase, p.ctx.cadena.id, texto(fd, "rutinaId"), todos(fd, "socio")));
  if (r.ok) redirect(`${rutaDeRutinas(p.ctx.cadena.slug)}?pestana=mis-asignaciones`);
  if ((r.error !== "SOCIO_NO_ASIGNABLE" && r.error !== "YA_ASIGNADA") || !r.detalle) return { ...fallo(r), socioConError: null, yaAsignada: false };
  const visibles = await intentar(() => rutinas.sociosParaAsignar(p.base.supabase, p.ctx.cadena.id));
  const nombre = (visibles.ok ? visibles.valor.find((s) => s.id === r.detalle)?.nombre : undefined) ?? tr.asignaciones.socioSinNombre;
  return { ok: false, estado: r.estado, mensaje: mensajeDeError(r.error, nombre), socioConError: r.detalle, yaAsignada: r.error === "YA_ASIGNADA" };
}

export async function desactivarAsignacionAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "rutinas");
  if (!p.ok) return p.estado;
  const r = await intentar(() => rutinas.desactivarAsignacion(p.base.supabase, texto(fd, "asignacionId")));
  return responder(r, tr.asignaciones.desactivada, EN_DIALOGO);
}

/** Buscador del selector de ejercicios del editor (mockup 5). */
export async function buscarEjerciciosRutinaAccion(cadena: string, busqueda: string, equipamiento: string): Promise<rutinas.EjercicioParaRutina[]> {
  const fd = new FormData();
  fd.set("cadena", cadena);
  const p = await prepararAccion(fd, "rutinas");
  if (!p.ok) return [];
  const equipo = equipamientoSchema.safeParse(equipamiento);
  const r = await intentar(() => rutinas.buscarEjerciciosParaRutina(p.base.supabase, p.ctx.cadena.id, busqueda, equipo.success ? equipo.data : null));
  return r.ok ? r.valor : [];
}

// Desafíos (C-41) --------------------------------------------------------------------

export interface EstadoDesafioForm extends EstadoAccion {
  errores: ErroresDesafio;
}

const rutaDeDesafios = (slug: string) => `/panel/${slug}/desafios`;

/** Crea o edita un desafío y lleva a su detalle. Los errores vuelven por campo. */
export async function guardarDesafioAccion(_: EstadoDesafioForm, fd: FormData): Promise<EstadoDesafioForm> {
  const p = await prepararAccion(fd, "desafios");
  if (!p.ok) return { ...p.estado, errores: {} };
  const tipo = tipoDesafioSchema.safeParse(texto(fd, "tipo"));
  const r = await intentar(() =>
    desafios.guardarDesafio(p.base.supabase, p.ctx.cadena.id, texto(fd, "desafioId") || null, {
      titulo: texto(fd, "titulo"),
      descripcion: texto(fd, "descripcion"),
      tipo: tipo.success ? tipo.data : "cantidad_entrenamientos",
      ejercicioId: texto(fd, "ejercicioId") || null,
      objetivo: texto(fd, "objetivo"),
      inicio: texto(fd, "inicio"),
      fin: texto(fd, "fin"),
      rankingVisible: texto(fd, "rankingVisible") === "on",
    }),
  );
  if (!r.ok) return { ...fallo(r), errores: {} };
  if (!r.valor.ok) return { ok: false, estado: 400, mensaje: null, errores: r.valor.errores };
  redirect(`${rutaDeDesafios(p.ctx.cadena.slug)}/${r.valor.id}`);
}

export async function borrarDesafioAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "desafios");
  if (!p.ok) return p.estado;
  const r = await intentar(() => desafios.borrarDesafio(p.base.supabase, texto(fd, "desafioId")));
  if (r.ok) redirect(rutaDeDesafios(p.ctx.cadena.slug));
  return responder(r);
}

export async function guardarUmbralAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "metricas");
  if (!p.ok) return p.estado;
  // La base exige Jefe: un admin de sede recibe SIN_PERMISO.
  const r = await intentar(() => metricas.guardarUmbral(p.base.supabase, p.ctx.cadena.id, texto(fd, "dias")));
  if (r.ok && !r.valor.ok) return { ok: false, estado: 400, mensaje: textos.panel.metricas.umbralInvalido };
  return responder(r, (v) => (v.ok ? textos.panel.metricas.umbralGuardado(v.dias) : ""), { refrescar: false });
}

export async function ocultarAliasAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "desafios");
  if (!p.ok) return p.estado;
  const r = await intentar(() => desafios.ocultarAlias(p.base.supabase, texto(fd, "participacionId")));
  // El diálogo vuelve a pedir la página al cerrarse.
  return responder(r, textos.panel.desafios.ocultar.hecho, { refrescar: false });
}

// Avisos ---------------------------------------------------------------------

/** Cuántos socios lo recibirían con el destino elegido. Solo el número: el panel no muestra quiénes. */
export async function alcanceAvisoAccion(fd: FormData): Promise<{ ok: boolean; cantidad: number | null }> {
  const p = await prepararAccion(fd, "avisos");
  if (!p.ok) return { ok: false, cantidad: null };
  const sedeId = texto(fd, "sedeId") || null;
  const r = await intentar(() => avisos.alcanceDeAviso(p.base.supabase, p.ctx.cadena.id, sedeId, texto(fd, "segmento") === "riesgo"));
  return r.ok ? { ok: true, cantidad: r.valor } : { ok: false, cantidad: null };
}

export async function enviarAvisoAccion(_: EstadoAccion, fd: FormData): Promise<EstadoAccion> {
  const p = await prepararAccion(fd, "avisos");
  if (!p.ok) return p.estado;
  const ta = textos.panel.avisos;
  const r = await intentar(() =>
    avisos.enviarAviso(p.base.supabase, p.ctx.cadena.id, {
      sedeId: texto(fd, "sedeId") || null,
      soloEnRiesgo: texto(fd, "segmento") === "riesgo",
      titulo: texto(fd, "titulo"),
      cuerpo: texto(fd, "cuerpo"),
    }),
  );
  if (r.ok && !r.valor.ok) {
    const mensajes = { VACIO: ta.errorVacio, TITULO_LARGO: ta.errorTituloLargo, TEXTO_LARGO: ta.errorTextoLargo } as const;
    return { ok: false, estado: 400, mensaje: mensajes[r.valor.error] };
  }
  // El diálogo vuelve a pedir la página al cerrarse: ahí aparecen el historial y los avisos que quedan.
  return responder(r, (v) => (v.ok ? ta.enviado(v.destinatarios) : ""), EN_DIALOGO);
}
