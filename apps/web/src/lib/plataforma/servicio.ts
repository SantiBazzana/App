import {
  cadenaNuevaSchema,
  invitacionPlataformaSchema,
  jefeInicialSchema,
  leerCsvSocios,
  mailBienvenidaJefe,
  mailInvitacionSocio,
  marcaSchema,
  sedeNuevaSchema,
  sumarJefeInicial,
  type Database,
  type EnviadorDeMails,
  type EstadoInvitacionLote,
  type JefeSumado,
  type MarcaDeMail,
  type MotivoFilaCsv,
} from "@app/shared";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import { codigoDe, estadoDeCodigo, type EstadoHttp } from "./errores";

/**
 * Operaciones del panel de plataforma (C-08). Las usan las Server Actions, las páginas y los tests de
 * integración, con el contexto inyectado. Cada una empieza exigiendo superadmin (design D2, capa 1);
 * la base lo vuelve a exigir en cada RPC (capa 2) y la RLS cuida las tablas (capa 3).
 */

/** `detalle`: texto crudo de un tercero (p. ej. el motivo con que el proveedor rechazó un mail). */
export type Respuesta<T> = { ok: true; valor: T } | { ok: false; estado: EstadoHttp; error: string; detalle?: string };

type Supabase = SupabaseClient<Database>;
type Tabla<N extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][N]["Row"];

export interface Contexto {
  /** Cliente con la sesión de quien actúa (nunca la service role). */
  supabase: Supabase;
  /** Proveedor de mails; se pide solo al momento de mandar. */
  enviador(): { ok: true; valor: EnviadorDeMails } | { ok: false; error: string };
  /** Crea la cuenta de Auth del Jefe (único uso de la service role, design D3). Devuelve el id. */
  crearUsuario(datos: { email: string; nombre: string; apellido: string }): Promise<string>;
  /** URL pública del panel, sin barra final. */
  sitioUrl: string;
}

const prohibido = (): Respuesta<never> => ({ ok: false, estado: 403, error: "SIN_PERMISO" });

class ErrorDeAccion extends Error {
  readonly detalle: string | undefined;
  constructor(codigo: string, detalle?: string) {
    super(codigo);
    this.detalle = detalle;
  }
}
const error = (codigo: string, detalle?: string) => new ErrorDeAccion(codigo, detalle);

function falloDe(error: unknown): Respuesta<never> {
  const codigo = codigoDe(error);
  const fallo: Respuesta<never> = { ok: false, estado: estadoDeCodigo(codigo), error: codigo };
  return error instanceof ErrorDeAccion && error.detalle !== undefined ? { ...fallo, detalle: error.detalle } : fallo;
}

/** Capa 1: ¿la sesión es de un superadmin? Lee `perfil.es_superadmin` con la sesión del usuario. */
export async function exigirSuperadmin(supabase: Supabase): Promise<Respuesta<string>> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return prohibido();
  const { data, error: fallo } = await supabase.from("perfil").select("es_superadmin").eq("id", user.id).maybeSingle();
  if (fallo || !data?.es_superadmin) return prohibido();
  return { ok: true, valor: user.id };
}

async function protegida<T>(ctx: Contexto, accion: () => Promise<T>): Promise<Respuesta<T>> {
  const permiso = await exigirSuperadmin(ctx.supabase);
  if (!permiso.ok) return permiso;
  try {
    return { ok: true, valor: await accion() };
  } catch (e) {
    return falloDe(e);
  }
}

/** Resultado de PostgREST: lanza el error para que `protegida` lo traduzca. */
function sinError<T>(r: { data: T | null; error: unknown }): T {
  if (r.error) throw r.error;
  // Sin error, PostgREST siempre trae datos (null solo en RPC que no devuelven nada).
  return r.data as T;
}

/** Como `sinError`, para lecturas de una fila que puede no existir. */
function quizas<T>(r: { data: T | null; error: unknown }): T | null {
  if (r.error) throw r.error;
  return r.data;
}

function validar<S extends z.ZodType>(esquema: S, datos: unknown, codigosPorCampo: Record<string, string> = {}): z.infer<S> {
  const r = esquema.safeParse(datos);
  if (r.success) return r.data;
  const campo = String(r.error.issues[0]?.path[0] ?? "");
  throw error(codigosPorCampo[campo] ?? "DATOS_INVALIDOS");
}

// -----------------------------------------------------------------------------
// Cadenas, planes y marca
// -----------------------------------------------------------------------------

export type CadenaListada = Database["public"]["Functions"]["admin_plataforma_cadenas"]["Returns"][number];

export function listarCadenas(ctx: Contexto): Promise<Respuesta<CadenaListada[]>> {
  return protegida(ctx, async () => sinError(await ctx.supabase.rpc("admin_plataforma_cadenas")));
}

export function listarPlanes(ctx: Contexto): Promise<Respuesta<Tabla<"plan">[]>> {
  return protegida(ctx, async () =>
    sinError(await ctx.supabase.from("plan").select("*").eq("activo", true).order("nombre")),
  );
}

export interface Cadena {
  gimnasio: Tabla<"gimnasio">;
  plan: string | null;
  logoUrl: string | null;
}

function urlDeLogo(supabase: Supabase, ruta: string | null): string | null {
  return ruta ? supabase.storage.from("marcas").getPublicUrl(ruta).data.publicUrl : null;
}

async function cargarCadena(supabase: Supabase, id: string): Promise<Cadena> {
  const lectura = await supabase.from("gimnasio").select("*").eq("id", id).maybeSingle();
  if (lectura.error) throw lectura.error;
  const gimnasio: Tabla<"gimnasio"> | null = lectura.data;
  if (!gimnasio) throw error("CADENA_INEXISTENTE");
  let plan: string | null = null;
  if (gimnasio.plan_id) {
    const p = await supabase.from("plan").select("nombre").eq("id", gimnasio.plan_id).maybeSingle();
    if (p.error) throw p.error;
    plan = p.data?.nombre ?? null;
  }
  return { gimnasio, plan, logoUrl: urlDeLogo(supabase, gimnasio.logo_path) };
}

export function leerCadena(ctx: Contexto, id: string): Promise<Respuesta<Cadena>> {
  return protegida(ctx, () => cargarCadena(ctx.supabase, id));
}

export function crearCadena(ctx: Contexto, datos: unknown): Promise<Respuesta<string>> {
  return protegida(ctx, async () => {
    const d = validar(cadenaNuevaSchema, datos, { nombre: "NOMBRE_INVALIDO", slug: "SLUG_INVALIDO", planId: "PLAN_INEXISTENTE" });
    return sinError(await ctx.supabase.rpc("admin_plataforma_crear_cadena", { p_nombre: d.nombre, p_slug: d.slug, p_plan: d.planId }));
  });
}

export function cambiarEstadoCadena(ctx: Contexto, id: string, estado: "activo" | "suspendido"): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_cambiar_estado_cadena", { p_gimnasio: id, p_estado: estado }));
  });
}

export function cambiarPlan(ctx: Contexto, id: string, planId: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_cambiar_plan", { p_gimnasio: id, p_plan: planId }));
  });
}

export const TIPOS_DE_LOGO = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" } as const;
export const MAX_BYTES_LOGO = 1024 * 1024;

export interface LogoNuevo {
  /** El archivo subido, o null para dejar el actual. */
  archivo: Blob | null;
  quitar: boolean;
}

function extensionDeLogo(tipo: string): string | null {
  return Object.hasOwn(TIPOS_DE_LOGO, tipo) ? TIPOS_DE_LOGO[tipo as keyof typeof TIPOS_DE_LOGO] : null;
}

export function actualizarMarca(ctx: Contexto, id: string, datos: unknown, logo: LogoNuevo): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    const d = validar(marcaSchema, datos, { nombre: "NOMBRE_INVALIDO", nombreApp: "NOMBRE_APP_INVALIDO", colorAcento: "COLOR_INVALIDO" });
    const actual = await cargarCadena(ctx.supabase, id);
    let ruta = logo.quitar ? null : actual.gimnasio.logo_path;

    if (logo.archivo && logo.archivo.size > 0) {
      const extension = extensionDeLogo(logo.archivo.type);
      if (!extension || logo.archivo.size > MAX_BYTES_LOGO) throw error("LOGO_INVALIDO");
      ruta = `${id}/logo-${Date.now()}.${extension}`;
      const subida = await ctx.supabase.storage
        .from("marcas")
        .upload(ruta, logo.archivo, { contentType: logo.archivo.type, upsert: false });
      if (subida.error) throw error(subida.error.message.includes("row-level security") ? "SIN_PERMISO" : "LOGO_INVALIDO");
    }

    sinError(
      await ctx.supabase.rpc("admin_plataforma_actualizar_marca", {
        p_gimnasio: id,
        p_nombre: d.nombre,
        p_nombre_app: d.nombreApp ?? "",
        p_color_acento: d.colorAcento,
        p_logo_path: ruta ?? "",
      }),
    );
  });
}

/** La marca de la cadena para los mails (design D10). */
async function marcaDeMail(supabase: Supabase, gimnasioId: string): Promise<MarcaDeMail> {
  const { gimnasio, logoUrl } = await cargarCadena(supabase, gimnasioId);
  return { nombreCadena: gimnasio.nombre, nombreApp: gimnasio.nombre_app, colorAcento: gimnasio.color_acento, logoUrl };
}

// -----------------------------------------------------------------------------
// Sedes
// -----------------------------------------------------------------------------

export function listarSedes(ctx: Contexto, gimnasioId: string): Promise<Respuesta<Tabla<"sede">[]>> {
  return protegida(ctx, async () =>
    sinError(await ctx.supabase.from("sede").select("*").eq("gimnasio_id", gimnasioId).order("estado").order("nombre")),
  );
}

export function crearSede(ctx: Contexto, gimnasioId: string, datos: unknown): Promise<Respuesta<string>> {
  return protegida(ctx, async () => {
    const d = validar(sedeNuevaSchema, datos, { nombre: "NOMBRE_INVALIDO" });
    return sinError(
      await ctx.supabase.rpc("crear_sede", { p_gimnasio: gimnasioId, p_nombre: d.nombre, p_direccion: d.direccion ?? "", p_zona_horaria: "" }),
    );
  });
}

export function cerrarSede(ctx: Contexto, sedeId: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("cerrar_sede", { p_sede: sedeId }));
  });
}

export function reabrirSede(ctx: Contexto, sedeId: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_reabrir_sede", { p_sede: sedeId }));
  });
}

// -----------------------------------------------------------------------------
// Jefes de Administradores (design D5)
// -----------------------------------------------------------------------------

export type Jefe = Database["public"]["Functions"]["admin_plataforma_jefes"]["Returns"][number];

export function listarJefes(ctx: Contexto, gimnasioId: string): Promise<Respuesta<Jefe[]>> {
  return protegida(ctx, async () => sinError(await ctx.supabase.rpc("admin_plataforma_jefes", { p_gimnasio: gimnasioId })));
}

const urlCrearContrasena = (sitio: string, email: string) => `${sitio}/recuperar-clave?email=${encodeURIComponent(email)}`;

function enviadorOFallo(ctx: Contexto): EnviadorDeMails {
  const r = ctx.enviador();
  if (!r.ok) throw error(r.error);
  return r.valor;
}

export function sumarJefe(ctx: Contexto, gimnasioId: string, datos: unknown): Promise<Respuesta<JefeSumado>> {
  return protegida(ctx, async () => {
    const d = validar(jefeInicialSchema, datos);
    const marca = await marcaDeMail(ctx.supabase, gimnasioId);
    const enviador = enviadorOFallo(ctx);
    const r = await sumarJefeInicial(
      { gimnasioId, ...d },
      {
        buscarUsuario: async (email) => sinError(await ctx.supabase.rpc("admin_plataforma_usuario_por_email", { p_email: email })),
        crearUsuario: (datosCuenta) => ctx.crearUsuario(datosCuenta),
        darDeAltaJefe: async (usuarioId, gimnasio) => {
          sinError(await ctx.supabase.rpc("alta_jefe_admin", { p_usuario: usuarioId, p_gimnasio: gimnasio }));
        },
        enviador,
        marca,
        urlCrearContrasena: (email) => urlCrearContrasena(ctx.sitioUrl, email),
      },
    );
    if (!r.ok) throw error(r.codigo);
    return r.valor;
  });
}

export function reenviarMailJefe(ctx: Contexto, gimnasioId: string, usuarioId: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    const jefes = sinError(await ctx.supabase.rpc("admin_plataforma_jefes", { p_gimnasio: gimnasioId }));
    const jefe = jefes.find((j) => j.usuario_id === usuarioId);
    if (!jefe) throw error("NO_ES_JEFE_ADMIN");
    const marca = await marcaDeMail(ctx.supabase, gimnasioId);
    const contenido = mailBienvenidaJefe({ marca, nombre: jefe.nombre ?? "", url: urlCrearContrasena(ctx.sitioUrl, jefe.email) });
    const [resultado] = await enviadorOFallo(ctx).enviar([{ para: jefe.email, ...contenido }]);
    if (!resultado?.ok) throw error("MAIL_RECHAZADO", resultado?.error ?? "sin respuesta del proveedor");
  });
}

export function bajaJefe(ctx: Contexto, gimnasioId: string, usuarioId: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("baja_jefe_admin", { p_gimnasio: gimnasioId, p_usuario: usuarioId }));
  });
}

// -----------------------------------------------------------------------------
// Invitaciones (design D8)
// -----------------------------------------------------------------------------

export type EstadoInvitacion = "vigente" | "vencida" | "revocada" | "agotada";

export interface InvitacionListada {
  id: string;
  codigo: string;
  rol: Database["public"]["Enums"]["rol_membresia"];
  sede: string | null;
  usos: number;
  usosMax: number | null;
  venceEn: string;
  estado: EstadoInvitacion;
}

export function estadoDeInvitacion(i: Pick<Tabla<"invitacion">, "revocada_en" | "vence_en" | "usos" | "usos_max">, ahora = new Date()): EstadoInvitacion {
  if (i.revocada_en) return "revocada";
  if (i.usos_max !== null && i.usos >= i.usos_max) return "agotada";
  if (new Date(i.vence_en) <= ahora) return "vencida";
  return "vigente";
}

export function listarInvitaciones(ctx: Contexto, gimnasioId: string): Promise<Respuesta<InvitacionListada[]>> {
  return protegida(ctx, async () => {
    const filas = sinError(
      await ctx.supabase
        .from("invitacion")
        .select("id, codigo, rol, usos, usos_max, vence_en, revocada_en, sede_id")
        .eq("gimnasio_id", gimnasioId)
        .is("lote_id", null)
        .order("creado_en", { ascending: false })
        .limit(200),
    );
    const sedes = sinError(await ctx.supabase.from("sede").select("id, nombre").eq("gimnasio_id", gimnasioId));
    const nombreDeSede = new Map(sedes.map((s) => [s.id, s.nombre]));
    return filas.map((f) => ({
      id: f.id,
      codigo: f.codigo,
      rol: f.rol,
      sede: f.sede_id ? (nombreDeSede.get(f.sede_id) ?? null) : null,
      usos: f.usos,
      usosMax: f.usos_max,
      venceEn: f.vence_en,
      estado: estadoDeInvitacion(f),
    }));
  });
}

export function leerInvitacion(ctx: Contexto, id: string): Promise<Respuesta<Pick<Tabla<"invitacion">, "id" | "codigo" | "gimnasio_id">>> {
  return protegida(ctx, async () => {
    const fila = quizas(await ctx.supabase.from("invitacion").select("id, codigo, gimnasio_id").eq("id", id).maybeSingle());
    if (!fila) throw error("INVITACION_INEXISTENTE");
    return fila;
  });
}

export const urlDeInvitacion = (sitio: string, codigo: string) => `${sitio}/invitacion/${encodeURIComponent(codigo)}`;

export function crearInvitacion(ctx: Contexto, gimnasioId: string, datos: unknown): Promise<Respuesta<{ id: string; codigo: string }>> {
  return protegida(ctx, async () => {
    const d = validar(invitacionPlataformaSchema, datos, { usos: "USOS_INVALIDOS", dias: "VENCIMIENTO_INVALIDO", sedeId: "SEDE_INEXISTENTE" });
    const venceEn = new Date(Date.now() + d.dias * 24 * 60 * 60 * 1000).toISOString();
    const [fila] = sinError(
      await ctx.supabase.rpc("crear_invitacion", {
        p_gimnasio: gimnasioId,
        p_rol: d.rol,
        p_sede: d.sedeId,
        p_usos_max: d.usos,
        p_vence_en: venceEn,
        p_email: "",
      }),
    );
    if (!fila) throw error("DESCONOCIDO");
    return fila;
  });
}

export function revocarInvitacion(ctx: Contexto, invitacionId: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_revocar_invitacion", { p_invitacion: invitacionId }));
  });
}

// -----------------------------------------------------------------------------
// Alta masiva (design D9)
// -----------------------------------------------------------------------------

export type MotivoAlta = MotivoFilaCsv | "SEDE_INEXISTENTE" | "SEDE_CERRADA" | "YA_ES_SOCIO" | "YA_INVITADO";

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

const normalizarNombre = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

async function revisar(supabase: Supabase, gimnasioId: string, archivo: ArchivoCsv): Promise<ReporteAlta> {
  const leido = leerCsvSocios(archivo.texto);
  if (!leido.ok) throw error(leido.codigo);

  const sedes = sinError(await supabase.from("sede").select("id, nombre, estado").eq("gimnasio_id", gimnasioId));
  const porNombre = new Map(sedes.map((s) => [normalizarNombre(s.nombre), s]));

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
    else candidatas.push({ ...fila, sedeId: sede.id });
  }
  const conError = salteadas.length;

  const duplicadas =
    candidatas.length === 0
      ? []
      : sinError(
          await supabase.rpc("admin_plataforma_revisar_alta_masiva", {
            p_gimnasio: gimnasioId,
            p_emails: candidatas.map((f) => f.email),
          }),
        );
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

/** Paso 1: lee y valida el archivo y pregunta a la base por duplicados. No guarda nada. */
export function revisarAltaMasiva(ctx: Contexto, gimnasioId: string, archivo: ArchivoCsv): Promise<Respuesta<ReporteAlta>> {
  return protegida(ctx, () => revisar(ctx.supabase, gimnasioId, archivo));
}

export interface ResultadoEnvios {
  enviados: number;
  conError: number;
  sinEnviar: number;
}

type InvitacionAEnviar = Pick<Tabla<"invitacion">, "id" | "codigo" | "email" | "nombre_invitado" | "vence_en">;

const TANDA = 100;
/** Corte del envío dentro de una acción (design D9): lo que falta queda "Sin enviar". */
export const LIMITE_ENVIO_MS = 50_000;

async function enviarInvitaciones(
  ctx: Contexto,
  gimnasioId: string,
  invitaciones: InvitacionAEnviar[],
  limiteMs: number,
): Promise<ResultadoEnvios> {
  const resultado: ResultadoEnvios = { enviados: 0, conError: 0, sinEnviar: invitaciones.length };
  if (invitaciones.length === 0) return resultado;
  const enviador = ctx.enviador();
  if (!enviador.ok) return resultado;
  const marca = await marcaDeMail(ctx.supabase, gimnasioId);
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
        url: urlDeInvitacion(ctx.sitioUrl, inv.codigo),
        venceEn: new Date(inv.vence_en),
      }),
    }));
    const envios = await enviador.valor.enviar(mails);
    const okIds = tanda.filter((_, j) => envios[j]?.ok === true).map((inv) => inv.id);
    if (okIds.length > 0) sinError(await ctx.supabase.rpc("admin_plataforma_registrar_envios", { p_ids: okIds, p_error: "" }));
    for (const [j, inv] of tanda.entries()) {
      const envio = envios[j];
      if (envio && !envio.ok) sinError(await ctx.supabase.rpc("admin_plataforma_registrar_envios", { p_ids: [inv.id], p_error: envio.error }));
    }
    resultado.enviados += okIds.length;
    resultado.conError += tanda.length - okIds.length;
    resultado.sinEnviar -= tanda.length;
  }
  return resultado;
}

async function invitacionesParaEnviar(supabase: Supabase, gimnasioId: string, ids: string[]): Promise<InvitacionAEnviar[]> {
  if (ids.length === 0) return [];
  return sinError(
    await supabase
      .from("invitacion")
      .select("id, codigo, email, nombre_invitado, vence_en")
      .eq("gimnasio_id", gimnasioId)
      .in("id", ids)
      .order("nombre_invitado"),
  );
}

export interface AltaConfirmada extends ResultadoEnvios {
  loteId: string;
  invitadas: number;
}

/** Paso 2: repite la revisión en el servidor, crea el lote y manda los mails en tandas. */
export function confirmarAltaMasiva(
  ctx: Contexto,
  gimnasioId: string,
  archivo: ArchivoCsv,
  limiteMs = LIMITE_ENVIO_MS,
): Promise<Respuesta<AltaConfirmada>> {
  return protegida(ctx, async () => {
    const reporte = await revisar(ctx.supabase, gimnasioId, archivo);
    if (reporte.listas.length === 0) throw error("DATOS_INVALIDOS");
    const creado = sinError(
      await ctx.supabase.rpc("admin_plataforma_alta_masiva", {
        p_gimnasio: gimnasioId,
        p_nombre_archivo: archivo.nombre.slice(0, 200),
        p_filas: reporte.listas.map((f) => ({ nombre: f.nombre, email: f.email, sedeId: f.sedeId })),
        p_filas_con_error: reporte.conteo.conError,
      }),
    );
    const loteId = typeof creado === "object" && creado !== null && "loteId" in creado ? String(creado.loteId) : "";
    const invitadas = typeof creado === "object" && creado !== null && "invitadas" in creado ? Number(creado.invitadas) : 0;
    if (!loteId) throw error("DESCONOCIDO");

    const nuevas = sinError(
      await ctx.supabase
        .from("invitacion")
        .select("id, codigo, email, nombre_invitado, vence_en")
        .eq("lote_id", loteId)
        .order("nombre_invitado"),
    );
    const envios = await enviarInvitaciones(ctx, gimnasioId, nuevas, limiteMs);
    return { loteId, invitadas, ...envios };
  });
}

/** Reenvía (o manda por primera vez) las invitaciones del lote que la base deja reenviar. */
export function reenviarInvitaciones(
  ctx: Contexto,
  gimnasioId: string,
  ids: string[],
  limiteMs = LIMITE_ENVIO_MS,
): Promise<Respuesta<ResultadoEnvios>> {
  return protegida(ctx, async () => {
    const propias = (await invitacionesParaEnviar(ctx.supabase, gimnasioId, ids)).map((i) => i.id);
    if (propias.length === 0) return { enviados: 0, conError: 0, sinEnviar: 0 };
    const listas = sinError(await ctx.supabase.rpc("admin_plataforma_preparar_reenvio", { p_ids: propias })).map((f) => f.id);
    return enviarInvitaciones(ctx, gimnasioId, await invitacionesParaEnviar(ctx.supabase, gimnasioId, listas), limiteMs);
  });
}

export type Lote = Database["public"]["Functions"]["admin_plataforma_lotes"]["Returns"][number];
export type PersonaDeLote = Omit<Database["public"]["Functions"]["admin_plataforma_invitaciones_lote"]["Returns"][number], "estado"> & {
  estado: EstadoInvitacionLote;
};

export function listarLotes(ctx: Contexto, gimnasioId: string): Promise<Respuesta<Lote[]>> {
  return protegida(ctx, async () => sinError(await ctx.supabase.rpc("admin_plataforma_lotes", { p_gimnasio: gimnasioId })));
}

const ESTADOS_LOTE = new Set<string>(["sumada", "pendiente", "sin_enviar", "error_envio", "vencida", "revocada"]);
const esEstadoLote = (e: string): e is EstadoInvitacionLote => ESTADOS_LOTE.has(e);

export function personasDeLote(ctx: Contexto, loteId: string): Promise<Respuesta<PersonaDeLote[]>> {
  return protegida(ctx, async () => {
    const filas = sinError(await ctx.supabase.rpc("admin_plataforma_invitaciones_lote", { p_lote: loteId }));
    return filas.map((f) => ({ ...f, estado: esEstadoLote(f.estado) ? f.estado : "pendiente" }));
  });
}

// -----------------------------------------------------------------------------
// Registro de acciones (design D4)
// -----------------------------------------------------------------------------

export type AccionRegistrada = Database["public"]["Functions"]["admin_plataforma_registro"]["Returns"][number];

export function leerRegistro(ctx: Contexto, gimnasioId?: string): Promise<Respuesta<AccionRegistrada[]>> {
  return protegida(ctx, async () =>
    sinError(await ctx.supabase.rpc("admin_plataforma_registro", gimnasioId ? { p_gimnasio: gimnasioId } : {})),
  );
}
