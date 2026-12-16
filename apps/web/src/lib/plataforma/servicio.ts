import {
  alimentoGlobalSchema,
  avanceBorradoSchema,
  cadenaNuevaSchema,
  confirmaBaja,
  ejercicioGlobalSchema,
  emailDeConsentimientoSchema,
  invitacionPlataformaSchema,
  jefeInicialSchema,
  mailBienvenidaJefe,
  marcaSchema,
  resumenBorradoSchema,
  sedeNuevaSchema,
  sumarJefeInicial,
  type AvanceBorrado,
  type Database,
  type EnviadorDeMails,
  type JefeSumado,
  type ResumenBorrado,
} from "@app/shared";
import { z } from "zod";
import * as nucleo from "@/lib/invitaciones/nucleo";
import { limpiarLogo, resolverLogo, type LogoNuevo } from "@/lib/marca/logo";
import {
  enviadorOFallo,
  error,
  intentar,
  marcaDeMail,
  prohibido,
  quizas,
  sinError,
  urlCrearContrasena,
  urlDeLogo,
  validar,
  type ArchivoCsv,
  type AltaConfirmada,
  type Lote,
  type PersonaDeLote,
  type ReporteAlta,
  type Respuesta,
  type ResultadoEnvios,
  type Supabase,
  type Tabla,
} from "@/lib/invitaciones/nucleo";

export {
  LIMITE_ENVIO_MS,
  urlDeInvitacion,
  type AltaConfirmada,
  type ArchivoCsv,
  type FilaLista,
  type FilaSalteada,
  type Lote,
  type MotivoAlta,
  type PersonaDeLote,
  type ReporteAlta,
  type Respuesta,
  type ResultadoEnvios,
} from "@/lib/invitaciones/nucleo";

/**
 * Operaciones del panel de plataforma (C-08). Las usan las Server Actions, las páginas y los tests de
 * integración, con el contexto inyectado. Cada una empieza exigiendo superadmin (design D2, capa 1);
 * la base lo vuelve a exigir en cada RPC (capa 2) y la RLS cuida las tablas (capa 3).
 */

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
  return intentar(accion);
}

// -----------------------------------------------------------------------------
// Cadenas, planes y marca
// -----------------------------------------------------------------------------

export type CadenaListada = Database["public"]["Functions"]["admin_plataforma_cadenas"]["Returns"][number];

export function listarCadenas(ctx: Contexto): Promise<Respuesta<CadenaListada[]>> {
  return protegida(ctx, async () => sinError(await ctx.supabase.rpc("admin_plataforma_cadenas")));
}

export interface Cadena {
  gimnasio: Tabla<"gimnasio">;
  logoUrl: string | null;
}

async function cargarCadena(supabase: Supabase, id: string): Promise<Cadena> {
  const lectura = await supabase.from("gimnasio").select("*").eq("id", id).maybeSingle();
  if (lectura.error) throw lectura.error;
  const gimnasio: Tabla<"gimnasio"> | null = lectura.data;
  if (!gimnasio) throw error("CADENA_INEXISTENTE");
  return { gimnasio, logoUrl: urlDeLogo(supabase, gimnasio.logo_path) };
}

export function leerCadena(ctx: Contexto, id: string): Promise<Respuesta<Cadena>> {
  return protegida(ctx, () => cargarCadena(ctx.supabase, id));
}

export function crearCadena(ctx: Contexto, datos: unknown): Promise<Respuesta<string>> {
  return protegida(ctx, async () => {
    const d = validar(cadenaNuevaSchema, datos, { nombre: "NOMBRE_INVALIDO", slug: "SLUG_INVALIDO" });
    return sinError(await ctx.supabase.rpc("admin_plataforma_crear_cadena", { p_nombre: d.nombre, p_slug: d.slug, p_ia: d.ia }));
  });
}

export function cambiarEstadoCadena(ctx: Contexto, id: string, estado: "activo" | "suspendido"): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_cambiar_estado_cadena", { p_gimnasio: id, p_estado: estado }));
  });
}

/** Enciende o apaga el análisis de comidas con IA de la cadena (C-44, D1). Apagado no borra nada. */
export function cambiarIa(ctx: Contexto, id: string, activo: boolean): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_cambiar_ia", { p_gimnasio: id, p_activo: activo }));
  });
}

/** Baja reversible: solo lectura y nada se borra. Hay que escribir el identificador de la cadena (C-44, D2). */
export function darDeBajaCadena(ctx: Contexto, id: string, slugEscrito: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    const lectura = await ctx.supabase.from("gimnasio").select("slug").eq("id", id).maybeSingle();
    if (lectura.error) throw lectura.error;
    if (!lectura.data) throw error("CADENA_INEXISTENTE");
    if (!confirmaBaja(lectura.data.slug, slugEscrito)) throw error("CONFIRMACION_INVALIDA");
    sinError(await ctx.supabase.rpc("admin_plataforma_dar_de_baja_cadena", { p_gimnasio: id, p_slug: slugEscrito.trim() }));
  });
}

export function reactivarCadena(ctx: Contexto, id: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_reactivar_cadena", { p_gimnasio: id }));
  });
}

// -----------------------------------------------------------------------------
// Borrado definitivo y datos para el gimnasio (C-54)
// -----------------------------------------------------------------------------

/** Cuándo se dio de baja y cuándo se borró cada cadena que no está en servicio. */
export function fechasDeBaja(ctx: Contexto): Promise<Respuesta<Map<string, { bajaEn: string | null; borradaEn: string | null }>>> {
  return protegida(ctx, async () => {
    const r = await ctx.supabase.from("gimnasio").select("id, baja_en, borrada_en").in("estado", ["baja", "borrada"]);
    if (r.error) throw r.error;
    return new Map(r.data.map((g) => [g.id, { bajaEn: g.baja_en, borradaEn: g.borrada_en }]));
  });
}

export function resumenBorrado(ctx: Contexto, id: string): Promise<Respuesta<ResumenBorrado>> {
  return protegida(ctx, async () =>
    resumenBorradoSchema.parse(sinError(await ctx.supabase.rpc("admin_plataforma_resumen_borrado", { p_gimnasio: id }))),
  );
}

/** `null` si el borrado no se inició. */
export function avanceBorrado(ctx: Contexto, id: string): Promise<Respuesta<AvanceBorrado | null>> {
  return protegida(ctx, async () => {
    const dato = sinError(await ctx.supabase.rpc("admin_plataforma_avance_borrado", { p_gimnasio: id }));
    return dato === null ? null : avanceBorradoSchema.parse(dato);
  });
}

/** Segundo paso de la baja: exige plazo vencido y el identificador escrito. */
export function iniciarBorrado(ctx: Contexto, id: string, slugEscrito: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_iniciar_borrado", { p_gimnasio: id, p_slug: slugEscrito.trim() }));
  });
}

/** Llama a una Edge Function con la sesión de quien actúa y traduce su código de error. */
async function invocar(ctx: Contexto, funcion: "borrar-cadena" | "exportar-cadena", gimnasioId: string): Promise<unknown> {
  const r = await ctx.supabase.functions.invoke<unknown>(funcion, { body: { gimnasioId } });
  if (!r.error) return r.data;
  const respuesta: unknown = (r.error as { context?: unknown }).context;
  if (respuesta instanceof Response) {
    const cuerpo = cuerpoDeErrorSchema.safeParse(await respuesta.json().catch(() => null));
    if (cuerpo.success) throw error(cuerpo.data.error.codigo);
  }
  throw r.error;
}

const cuerpoDeErrorSchema = z.object({ error: z.object({ codigo: z.string() }) });

/** Avanza una tanda del borrado. El panel la repite hasta que la etapa es `terminado`. */
export function pasoDeBorrado(ctx: Contexto, id: string): Promise<Respuesta<AvanceBorrado>> {
  return protegida(ctx, async () => avanceBorradoSchema.parse(await invocar(ctx, "borrar-cadena", id)));
}

const exportacionSchema = z.object({
  url: z.url(),
  nombreArchivo: z.string(),
  cantidades: z.record(z.string(), z.number().int().min(0)),
});
export type ExportacionDeCadena = z.infer<typeof exportacionSchema>;

export function exportarCadena(ctx: Contexto, id: string): Promise<Respuesta<ExportacionDeCadena>> {
  return protegida(ctx, async () => exportacionSchema.parse(await invocar(ctx, "exportar-cadena", id)));
}

// -----------------------------------------------------------------------------
// Catálogo global (C-44, D3): se lee con la RLS del superadmin y se escribe por RPC
// -----------------------------------------------------------------------------

export const POR_PAGINA = 25;

export interface FiltroCatalogo {
  busqueda?: string;
  conBorrados?: boolean;
  /** Desde 1. */
  pagina?: number;
}

/** Escapa lo que PostgREST toma como sintaxis del filtro `or`/`ilike`. */
const patron = (texto: string) => `%${texto.replace(/[%_\\,()]/g, " ").trim()}%`;

export type EjercicioGlobal = Tabla<"ejercicio">;

export function listarEjerciciosGlobales(
  ctx: Contexto,
  filtro: FiltroCatalogo & { equipamiento?: string; musculo?: string } = {},
): Promise<Respuesta<{ filas: EjercicioGlobal[]; total: number }>> {
  return protegida(ctx, async () => {
    const pagina = Math.max(1, filtro.pagina ?? 1);
    let consulta = ctx.supabase.from("ejercicio").select("*", { count: "exact" }).eq("ambito", "global");
    if (!filtro.conBorrados) consulta = consulta.is("borrado_en", null);
    if (filtro.busqueda?.trim()) consulta = consulta.ilike("nombre", patron(filtro.busqueda));
    if (filtro.equipamiento) consulta = consulta.eq("equipamiento", filtro.equipamiento as Database["public"]["Enums"]["equipamiento"]);
    if (filtro.musculo) consulta = consulta.eq("musculo_primario", filtro.musculo as Database["public"]["Enums"]["musculo"]);
    const r = await consulta.order("nombre").range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
    if (r.error) throw r.error;
    return { filas: r.data, total: r.count ?? r.data.length };
  });
}

export function leerEjercicioGlobal(ctx: Contexto, id: string): Promise<Respuesta<EjercicioGlobal>> {
  return protegida(ctx, async () => {
    const r = await ctx.supabase.from("ejercicio").select("*").eq("id", id).eq("ambito", "global").maybeSingle();
    if (r.error) throw r.error;
    if (!r.data) throw error("EJERCICIO_INEXISTENTE");
    return r.data;
  });
}

/** Crea (id nulo) o edita un ejercicio global. Devuelve su id. */
export function guardarEjercicioGlobal(ctx: Contexto, id: string | null, datos: unknown): Promise<Respuesta<string>> {
  return protegida(ctx, async () => {
    const d = validar(ejercicioGlobalSchema, datos);
    return sinError(
      await ctx.supabase.rpc("admin_plataforma_guardar_ejercicio", { p_id: id as string, p_datos: d }),
    );
  });
}

export function borrarEjercicioGlobal(ctx: Contexto, id: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_borrar_ejercicio", { p_id: id }));
  });
}

export type AlimentoGlobal = Tabla<"alimento">;
export type PorcionGlobal = Tabla<"porcion_alimento">;

export function listarAlimentosGlobales(
  ctx: Contexto,
  filtro: FiltroCatalogo & { fuente?: string; verificado?: boolean } = {},
): Promise<Respuesta<{ filas: AlimentoGlobal[]; total: number }>> {
  return protegida(ctx, async () => {
    const pagina = Math.max(1, filtro.pagina ?? 1);
    let consulta = ctx.supabase.from("alimento").select("*", { count: "exact" }).eq("ambito", "global");
    if (!filtro.conBorrados) consulta = consulta.is("borrado_en", null);
    if (filtro.busqueda?.trim()) consulta = consulta.ilike("nombre", patron(filtro.busqueda));
    if (filtro.fuente) consulta = consulta.eq("fuente", filtro.fuente as Database["public"]["Enums"]["fuente_alimento"]);
    if (filtro.verificado !== undefined) consulta = consulta.eq("verificado", filtro.verificado);
    const r = await consulta.order("nombre").range((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA - 1);
    if (r.error) throw r.error;
    return { filas: r.data, total: r.count ?? r.data.length };
  });
}

export function leerAlimentoGlobal(ctx: Contexto, id: string): Promise<Respuesta<{ alimento: AlimentoGlobal; porciones: PorcionGlobal[] }>> {
  return protegida(ctx, async () => {
    const a = await ctx.supabase.from("alimento").select("*").eq("id", id).eq("ambito", "global").maybeSingle();
    if (a.error) throw a.error;
    if (!a.data) throw error("ALIMENTO_INEXISTENTE");
    const p = await ctx.supabase.from("porcion_alimento").select("*").eq("alimento_id", id).order("nombre");
    if (p.error) throw p.error;
    return { alimento: a.data, porciones: p.data };
  });
}

export function guardarAlimentoGlobal(ctx: Contexto, id: string | null, datos: unknown): Promise<Respuesta<string>> {
  return protegida(ctx, async () => {
    const d = validar(alimentoGlobalSchema, datos);
    return sinError(await ctx.supabase.rpc("admin_plataforma_guardar_alimento", { p_id: id as string, p_datos: d }));
  });
}

export function verificarAlimentoGlobal(ctx: Contexto, id: string, verificado: boolean): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_verificar_alimento", { p_id: id, p_verificado: verificado }));
  });
}

export type MetricaCodigoBarras = Database["public"]["Functions"]["admin_plataforma_metricas_codigo_barras"]["Returns"][number];
export type CodigoPendiente = Database["public"]["Functions"]["admin_plataforma_codigos_pendientes"]["Returns"][number];

/** C-45: escaneos de los últimos 30 días por origen y resultado, sin datos de socios ni de cadenas. */
export function metricasDeCodigoBarras(ctx: Contexto): Promise<Respuesta<MetricaCodigoBarras[]>> {
  return protegida(ctx, async () => sinError(await ctx.supabase.rpc("admin_plataforma_metricas_codigo_barras")));
}

/** C-45: códigos que cargaron 3 socios o más y que la base global todavía no tiene (k-anonimato, design D9). */
export function codigosPendientes(ctx: Contexto): Promise<Respuesta<CodigoPendiente[]>> {
  return protegida(ctx, async () => sinError(await ctx.supabase.rpc("admin_plataforma_codigos_pendientes")));
}

export function borrarAlimentoGlobal(ctx: Contexto, id: string): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_borrar_alimento", { p_id: id }));
  });
}

// -----------------------------------------------------------------------------
// Auditoría de consentimientos (C-44, D4): solo lectura
// -----------------------------------------------------------------------------

export type TotalConsentimiento = Database["public"]["Functions"]["admin_plataforma_consentimientos_resumen"]["Returns"][number];
export type ConsentimientoDePersona = Database["public"]["Functions"]["admin_plataforma_consentimientos_de"]["Returns"][number];

export function resumenDeConsentimientos(ctx: Contexto, gimnasioId: string | null): Promise<Respuesta<TotalConsentimiento[]>> {
  return protegida(ctx, async () =>
    sinError(await ctx.supabase.rpc("admin_plataforma_consentimientos_resumen", { p_gimnasio: gimnasioId ?? undefined })),
  );
}

/** Historial de una persona por email exacto. La búsqueda queda registrada sin el email. */
export function consentimientosDe(ctx: Contexto, email: unknown): Promise<Respuesta<ConsentimientoDePersona[]>> {
  return protegida(ctx, async () => {
    const e = validar(emailDeConsentimientoSchema, email);
    return sinError(await ctx.supabase.rpc("admin_plataforma_consentimientos_de", { p_email: e }));
  });
}

/** Enciende o apaga el módulo de máquinas con QR (C-38, design D7). Apagado no borra nada. */
export function cambiarModuloMaquinas(ctx: Contexto, id: string, activo: boolean): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    sinError(await ctx.supabase.rpc("admin_plataforma_modulo_maquinas", { p_gimnasio: id, p_activo: activo }));
  });
}

export { MAX_BYTES_LOGO, TIPOS_DE_LOGO, type LogoNuevo } from "@/lib/marca/logo";

export function actualizarMarca(ctx: Contexto, id: string, datos: unknown, logo: LogoNuevo): Promise<Respuesta<void>> {
  return protegida(ctx, async () => {
    const d = validar(marcaSchema, datos, { nombre: "NOMBRE_INVALIDO", nombreApp: "NOMBRE_APP_INVALIDO", colorAcento: "COLOR_INVALIDO" });
    const actual = await cargarCadena(ctx.supabase, id);
    const anterior = actual.gimnasio.logo_path;
    const { ruta, subida } = await resolverLogo(ctx.supabase, id, logo, anterior);
    const r = await ctx.supabase.rpc("admin_plataforma_actualizar_marca", {
      p_gimnasio: id,
      p_nombre: d.nombre,
      p_nombre_app: d.nombreApp ?? "",
      p_color_acento: d.colorAcento,
      p_logo_path: ruta ?? "",
    });
    if (r.error) await limpiarLogo(ctx.supabase, subida);
    sinError(r);
    if (anterior !== ruta) await limpiarLogo(ctx.supabase, anterior);
  });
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
// Alta masiva (design D9): la lógica vive en lib/invitaciones (compartida con el panel, C-36).
// -----------------------------------------------------------------------------

/** Paso 1: lee y valida el archivo y pregunta a la base por duplicados. No guarda nada. */
export function revisarAltaMasiva(ctx: Contexto, gimnasioId: string, archivo: ArchivoCsv): Promise<Respuesta<ReporteAlta>> {
  return protegida(ctx, () => nucleo.revisarAlta(ctx.supabase, gimnasioId, archivo));
}

/** Paso 2: repite la revisión en el servidor, crea el lote y manda los mails en tandas. */
export function confirmarAltaMasiva(
  ctx: Contexto,
  gimnasioId: string,
  archivo: ArchivoCsv,
  limiteMs = nucleo.LIMITE_ENVIO_MS,
): Promise<Respuesta<AltaConfirmada>> {
  return protegida(ctx, () => nucleo.confirmarAlta(ctx, gimnasioId, archivo, "todas", limiteMs));
}

/** Reenvía (o manda por primera vez) las invitaciones del lote que la base deja reenviar. */
export function reenviarInvitaciones(
  ctx: Contexto,
  gimnasioId: string,
  ids: string[],
  limiteMs = nucleo.LIMITE_ENVIO_MS,
): Promise<Respuesta<ResultadoEnvios>> {
  return protegida(ctx, () => nucleo.reenviar(ctx, gimnasioId, ids, limiteMs));
}

export function listarLotes(ctx: Contexto, gimnasioId: string): Promise<Respuesta<Lote[]>> {
  return protegida(ctx, () => nucleo.lotes(ctx.supabase, gimnasioId));
}

export function personasDeLote(ctx: Contexto, loteId: string): Promise<Respuesta<PersonaDeLote[]>> {
  return protegida(ctx, () => nucleo.personasDeLote(ctx.supabase, loteId));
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
