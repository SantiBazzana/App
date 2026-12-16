import {
  leerCsvSocios,
  mailInvitacionSocio,
  type Database,
  type EnviadorDeMails,
  type EstadoInvitacionLote,
  type MarcaDeMail,
  type MotivoFilaCsv,
} from "@app/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { codigoDe, estadoDeCodigo, type EstadoHttp } from "@/lib/plataforma/errores";

/**
 * Lógica de invitaciones que comparten el panel de plataforma (C-08) y el panel del gimnasio (C-36,
 * design D4): alta masiva, envío de mails en tandas, reenvío, lotes y marca de los mails. No exige
 * ningún rol: cada servicio pone su guarda y la base valida el alcance en cada RPC.
 */

/** `detalle`: texto crudo de un tercero (p. ej. el motivo con que el proveedor rechazó un mail). */
export type Respuesta<T> = { ok: true; valor: T } | { ok: false; estado: EstadoHttp; error: string; detalle?: string };

export type Supabase = SupabaseClient<Database>;
export type Tabla<N extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][N]["Row"];

/** Lo mínimo para mandar invitaciones: la sesión de quien actúa, el proveedor de mails y la URL pública. */
export interface BaseDeInvitaciones {
  /** Cliente con la sesión de quien actúa (nunca la service role). */
  supabase: Supabase;
  /** Proveedor de mails; se pide solo al momento de mandar. */
  enviador(): { ok: true; valor: EnviadorDeMails } | { ok: false; error: string };
  /** URL pública del panel, sin barra final. */
  sitioUrl: string;
}

export const prohibido = (): Respuesta<never> => ({ ok: false, estado: 403, error: "SIN_PERMISO" });

export class ErrorDeAccion extends Error {
  readonly detalle: string | undefined;
  constructor(codigo: string, detalle?: string) {
    super(codigo);
    this.detalle = detalle;
  }
}
export const error = (codigo: string, detalle?: string) => new ErrorDeAccion(codigo, detalle);

export function falloDe(e: unknown): Respuesta<never> {
  const codigo = codigoDe(e);
  const fallo: Respuesta<never> = { ok: false, estado: estadoDeCodigo(codigo), error: codigo };
  return e instanceof ErrorDeAccion && e.detalle !== undefined ? { ...fallo, detalle: e.detalle } : fallo;
}

/** Corre la acción y traduce cualquier error a una `Respuesta` (la guarda de rol la pone quien llama). */
export async function intentar<T>(accion: () => Promise<T>): Promise<Respuesta<T>> {
  try {
    return { ok: true, valor: await accion() };
  } catch (e) {
    return falloDe(e);
  }
}

/** Resultado de PostgREST: lanza el error para que `intentar` lo traduzca. */
export function sinError<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error;
  // Sin error, PostgREST siempre trae datos (null solo en RPC que no devuelven nada).
  return r.data as T;
}

/** Como `sinError`, para lecturas de una fila que puede no existir. */
export function quizas<T>(r: { data: T | null; error: unknown }): T | null {
  if (r.error) throw r.error;
  return r.data;
}

export function validar<S extends z.ZodType>(esquema: S, datos: unknown, codigosPorCampo: Record<string, string> = {}): z.infer<S> {
  const r = esquema.safeParse(datos);
  if (r.success) return r.data;
  const campo = String(r.error.issues[0]?.path[0] ?? "");
  throw error(codigosPorCampo[campo] ?? "DATOS_INVALIDOS");
}

export function enviadorOFallo(base: BaseDeInvitaciones): EnviadorDeMails {
  const r = base.enviador();
  if (!r.ok) throw error(r.error);
  return r.valor;
}

export function urlDeLogo(supabase: Supabase, ruta: string | null): string | null {
  return ruta ? supabase.storage.from("marcas").getPublicUrl(ruta).data.publicUrl : null;
}

/** La marca de la cadena para los mails (design D10 de C-08). */
export async function marcaDeMail(supabase: Supabase, gimnasioId: string): Promise<MarcaDeMail> {
  const lectura = await supabase.from("gimnasio").select("nombre, nombre_app, color_acento, logo_path").eq("id", gimnasioId).maybeSingle();
  if (lectura.error) throw lectura.error;
  const g: Pick<Tabla<"gimnasio">, "nombre" | "nombre_app" | "color_acento" | "logo_path"> | null = lectura.data;
  if (!g) throw error("CADENA_INEXISTENTE");
  return { nombreCadena: g.nombre, nombreApp: g.nombre_app, colorAcento: g.color_acento, logoUrl: urlDeLogo(supabase, g.logo_path) };
}

export const urlDeInvitacion = (sitio: string, codigo: string) => `${sitio}/invitacion/${encodeURIComponent(codigo)}`;
export const urlCrearContrasena = (sitio: string, email: string) => `${sitio}/recuperar-clave?email=${encodeURIComponent(email)}&alta=1`;

// -----------------------------------------------------------------------------
// Alta masiva (design D9 de C-08, D4 de C-36)
// -----------------------------------------------------------------------------

export type MotivoAlta = MotivoFilaCsv | "SEDE_INEXISTENTE" | "SEDE_CERRADA" | "SEDE_FUERA_DE_ALCANCE" | "YA_ES_SOCIO" | "YA_INVITADO";

export interface FilaLista {
  linea: number;
  nombre: string;
  email: string;
  sede: string;
  sedeId: string;
}

export interface FilaSalteada {
  linea: number;
  nombre: string;
  email: string;
  sede: string;
  motivo: MotivoAlta;
  lineaOriginal?: number;
}

export interface ReporteAlta {
  nombreArchivo: string;
  leidas: number;
  listas: FilaLista[];
  salteadas: FilaSalteada[];
  conteo: { listas: number; conError: number; yaSocios: number; yaInvitadas: number };
}

export interface ArchivoCsv {
  nombre: string;
  texto: string;
}

/** Sedes donde quien sube el CSV puede invitar: todas (Jefe, superadmin) o una lista de ids (admin de sede). */
export type AlcanceDeSedes = "todas" | readonly string[];

const normalizarNombre = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

export async function revisarAlta(
  supabase: Supabase,
  gimnasioId: string,
  archivo: ArchivoCsv,
  alcance: AlcanceDeSedes = "todas",
): Promise<ReporteAlta> {
  const leido = leerCsvSocios(archivo.texto);
  if (!leido.ok) throw error(leido.codigo);

  const sedes = sinError(await supabase.from("sede").select("id, nombre, estado").eq("gimnasio_id", gimnasioId));
  const porNombre = new Map(sedes.map((s) => [normalizarNombre(s.nombre), s]));
  const alcanza = (id: string) => alcance === "todas" || alcance.includes(id);

  const salteadas: FilaSalteada[] = leido.valor.errores.map((e) => ({
    linea: e.linea,
    nombre: e.nombre,
    email: e.email,
    sede: e.sede,
    motivo: e.motivo,
    ...(e.lineaOriginal !== undefined ? { lineaOriginal: e.lineaOriginal } : {}),
  }));
  const candidatas: FilaLista[] = [];
  for (const fila of leido.valor.filas) {
    const sede = porNombre.get(normalizarNombre(fila.sede));
    if (!sede) salteadas.push({ ...fila, motivo: "SEDE_INEXISTENTE" });
    else if (sede.estado !== "activa") salteadas.push({ ...fila, motivo: "SEDE_CERRADA" });
    else if (!alcanza(sede.id)) salteadas.push({ ...fila, motivo: "SEDE_FUERA_DE_ALCANCE" });
    else candidatas.push({ ...fila, sedeId: sede.id });
  }
  const conError = salteadas.length;

  const duplicadas =
    candidatas.length === 0
      ? []
      : sinError(await supabase.rpc("revisar_alta_masiva", { p_gimnasio: gimnasioId, p_emails: candidatas.map((f) => f.email) }));
  const motivoDe = new Map(duplicadas.map((d) => [d.email, d.motivo]));
  const listas: FilaLista[] = [];
  let yaSocios = 0;
  let yaInvitadas = 0;
  for (const fila of candidatas) {
    const motivo = motivoDe.get(fila.email);
    if (motivo === "YA_ES_SOCIO" || motivo === "YA_INVITADO") {
      if (motivo === "YA_ES_SOCIO") yaSocios += 1;
      else yaInvitadas += 1;
      salteadas.push({ linea: fila.linea, nombre: fila.nombre, email: fila.email, sede: fila.sede, motivo });
    } else {
      listas.push(fila);
    }
  }
  salteadas.sort((a, b) => a.linea - b.linea);
  return {
    nombreArchivo: archivo.nombre,
    leidas: leido.valor.filas.length + leido.valor.errores.length,
    listas,
    salteadas,
    conteo: { listas: listas.length, conError, yaSocios, yaInvitadas },
  };
}

export interface ResultadoEnvios {
  enviados: number;
  conError: number;
  sinEnviar: number;
}

export type InvitacionAEnviar = Pick<Tabla<"invitacion">, "id" | "codigo" | "email" | "nombre_invitado" | "vence_en">;

const TANDA = 100;
/** Corte del envío dentro de una acción (design D9 de C-08): lo que falta queda "Sin enviar". */
export const LIMITE_ENVIO_MS = 50_000;

export async function enviarInvitaciones(
  base: BaseDeInvitaciones,
  gimnasioId: string,
  invitaciones: InvitacionAEnviar[],
  limiteMs: number = LIMITE_ENVIO_MS,
): Promise<ResultadoEnvios> {
  const resultado: ResultadoEnvios = { enviados: 0, conError: 0, sinEnviar: invitaciones.length };
  if (invitaciones.length === 0) return resultado;
  const enviador = base.enviador();
  if (!enviador.ok) return resultado;
  const marca = await marcaDeMail(base.supabase, gimnasioId);
  const inicio = Date.now();
  // Solo las individuales llevan email (las del lote siempre).
  const conEmail = invitaciones.filter((inv): inv is InvitacionAEnviar & { email: string } => inv.email !== null);
  resultado.sinEnviar = conEmail.length;

  for (let i = 0; i < conEmail.length; i += TANDA) {
    if (Date.now() - inicio > limiteMs) break;
    const tanda = conEmail.slice(i, i + TANDA);
    const mails = tanda.map((inv) => ({
      para: inv.email,
      ...mailInvitacionSocio({
        marca,
        nombre: inv.nombre_invitado ?? "",
        email: inv.email,
        codigo: inv.codigo,
        url: urlDeInvitacion(base.sitioUrl, inv.codigo),
        venceEn: new Date(inv.vence_en),
      }),
    }));
    const envios = await enviador.valor.enviar(mails);
    const okIds = tanda.filter((_, j) => envios[j]?.ok === true).map((inv) => inv.id);
    if (okIds.length > 0) sinError(await base.supabase.rpc("registrar_envios", { p_ids: okIds, p_error: "" }));
    for (const [j, inv] of tanda.entries()) {
      const envio = envios[j];
      if (envio && !envio.ok) sinError(await base.supabase.rpc("registrar_envios", { p_ids: [inv.id], p_error: envio.error }));
    }
    resultado.enviados += okIds.length;
    resultado.conError += tanda.length - okIds.length;
    resultado.sinEnviar -= tanda.length;
  }
  return resultado;
}

const COLUMNAS_A_ENVIAR = "id, codigo, email, nombre_invitado, vence_en";

async function invitacionesParaEnviar(supabase: Supabase, gimnasioId: string, ids: string[]): Promise<InvitacionAEnviar[]> {
  if (ids.length === 0) return [];
  return sinError(
    await supabase.from("invitacion").select(COLUMNAS_A_ENVIAR).eq("gimnasio_id", gimnasioId).in("id", ids).order("nombre_invitado"),
  );
}

export interface AltaConfirmada extends ResultadoEnvios {
  loteId: string;
  invitadas: number;
}

/** Paso 2: repite la revisión en el servidor, crea el lote y manda los mails en tandas. */
export async function confirmarAlta(
  base: BaseDeInvitaciones,
  gimnasioId: string,
  archivo: ArchivoCsv,
  alcance: AlcanceDeSedes = "todas",
  limiteMs: number = LIMITE_ENVIO_MS,
): Promise<AltaConfirmada> {
  const reporte = await revisarAlta(base.supabase, gimnasioId, archivo, alcance);
  if (reporte.listas.length === 0) throw error("DATOS_INVALIDOS");
  const creado = sinError(
    await base.supabase.rpc("alta_masiva", {
      p_gimnasio: gimnasioId,
      p_nombre_archivo: archivo.nombre.slice(0, 200),
      p_filas: reporte.listas.map((f) => ({ nombre: f.nombre, email: f.email, sedeId: f.sedeId })),
      p_filas_con_error: reporte.conteo.conError,
    }),
  );
  const loteId = typeof creado === "object" && creado !== null && "loteId" in creado ? String(creado.loteId) : "";
  const invitadas = typeof creado === "object" && creado !== null && "invitadas" in creado ? Number(creado.invitadas) : 0;
  if (!loteId) throw error("DESCONOCIDO");

  const nuevas = sinError(await base.supabase.from("invitacion").select(COLUMNAS_A_ENVIAR).eq("lote_id", loteId).order("nombre_invitado"));
  const envios = await enviarInvitaciones(base, gimnasioId, nuevas, limiteMs);
  return { loteId, invitadas, ...envios };
}

/** Reenvía (o manda por primera vez) las invitaciones que la base deja reenviar. */
export async function reenviar(
  base: BaseDeInvitaciones,
  gimnasioId: string,
  ids: string[],
  limiteMs: number = LIMITE_ENVIO_MS,
): Promise<ResultadoEnvios> {
  const propias = (await invitacionesParaEnviar(base.supabase, gimnasioId, ids)).map((i) => i.id);
  if (propias.length === 0) return { enviados: 0, conError: 0, sinEnviar: 0 };
  const listas = sinError(await base.supabase.rpc("preparar_reenvio", { p_ids: propias })).map((f) => f.id);
  return enviarInvitaciones(base, gimnasioId, await invitacionesParaEnviar(base.supabase, gimnasioId, listas), limiteMs);
}

export type Lote = Database["public"]["Functions"]["lotes_de_alta"]["Returns"][number];
export type PersonaDeLote = Omit<Database["public"]["Functions"]["invitaciones_del_lote"]["Returns"][number], "estado"> & {
  estado: EstadoInvitacionLote;
};

export async function lotes(supabase: Supabase, gimnasioId: string): Promise<Lote[]> {
  return sinError(await supabase.rpc("lotes_de_alta", { p_gimnasio: gimnasioId }));
}

const ESTADOS_LOTE = new Set<string>(["sumada", "pendiente", "sin_enviar", "error_envio", "vencida", "revocada"]);
const esEstadoLote = (e: string): e is EstadoInvitacionLote => ESTADOS_LOTE.has(e);

export async function personasDeLote(supabase: Supabase, loteId: string): Promise<PersonaDeLote[]> {
  const filas = sinError(await supabase.rpc("invitaciones_del_lote", { p_lote: loteId }));
  return filas.map((f) => ({ ...f, estado: esEstadoLote(f.estado) ? f.estado : "pendiente" }));
}
