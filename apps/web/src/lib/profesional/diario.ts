import {
  accesosDeSocioSchema,
  armarInforme,
  diarioLeidoSchema,
  type AccesoDeSocio,
  type Database,
  type DiarioAbierto,
  type Informe,
  type MetaProfesional,
} from "@app/shared";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * C-33 (design D1 y D6): lo que ve el profesional. `supabase` es el cliente con SU sesión: la base decide
 * qué le toca en cada llamada. `firmador` es la service role y se usa solo para firmar la dirección de las
 * fotos cuyas rutas devolvió esa lectura (nunca para leer datos).
 */

const SEGUNDOS_DE_FOTO = 600;
const SECCIONES_DEL_ENLACE: ReadonlySet<string> = new Set([
  "comidas",
  "fotos",
  "peso",
  "entrenamientos",
]);
const esToken = (token: string) => /^[\w-]{43}$/.test(token);

export type Cliente = SupabaseClient<Database>;
type Firmador = Pick<Cliente, "storage">;

export type DiarioParaVer =
  | { estado: "no_disponible" }
  | {
      estado: "ok";
      datos: DiarioAbierto;
      informe: Informe;
      fotos: Record<string, string>;
      fotosProgreso: Record<string, string>;
    };

export async function misSocios(supabase: Cliente): Promise<AccesoDeSocio[]> {
  const r = await supabase.rpc("mis_socios_profesional");
  if (r.error) throw r.error;
  return accesosDeSocioSchema.parse(r.data);
}

async function firmar(
  firmador: Firmador,
  bucket: "fotos-comida" | "fotos-progreso",
  rutas: string[],
): Promise<Record<string, string>> {
  const salida: Record<string, string> = {};
  if (rutas.length === 0) return salida;
  const firmadas = await firmador.storage.from(bucket).createSignedUrls(rutas, SEGUNDOS_DE_FOTO);
  // Si la firma falla, la página sale sin fotos antes que no salir.
  for (const f of firmadas.data ?? []) if (f.path && f.signedUrl) salida[f.path] = f.signedUrl;
  return salida;
}

export async function abrirDiario(
  supabase: Cliente,
  firmador: Firmador | null,
  acceso: { id: string; desde: string; hasta: string },
): Promise<DiarioParaVer> {
  const lectura = await supabase.rpc("leer_diario_profesional", {
    p_acceso: acceso.id,
    p_desde: acceso.desde,
    p_hasta: acceso.hasta,
  });
  if (lectura.error) throw lectura.error;
  const datos = diarioLeidoSchema.parse(lectura.data);
  if (datos.resultado !== "OK") return { estado: "no_disponible" };

  // El armado conoce las secciones de un enlace; medidas y fotos de progreso van aparte.
  const delEnlace = datos.secciones.filter(
    (s): s is "comidas" | "fotos" | "peso" | "entrenamientos" => SECCIONES_DEL_ENLACE.has(s),
  );
  const informe = armarInforme({ ...datos, secciones: delEnlace });
  const rutasComida = informe.dias.flatMap((d) => d.fotos);
  const rutasProgreso = (datos.fotosProgreso ?? []).map((f) => f.ruta);
  return {
    estado: "ok",
    datos,
    informe,
    fotos: firmador ? await firmar(firmador, "fotos-comida", rutasComida) : {},
    fotosProgreso: firmador ? await firmar(firmador, "fotos-progreso", rutasProgreso) : {},
  };
}

export type ResultadoDeAceptar =
  { estado: "ok"; accesoId: string } | { estado: "invalida"; motivo: string };

export async function aceptarInvitacion(
  supabase: Cliente,
  token: string,
): Promise<ResultadoDeAceptar> {
  if (!esToken(token)) return { estado: "invalida", motivo: "INVITACION_INVALIDA" };
  const r = await supabase.rpc("aceptar_invitacion_profesional", { p_token: token });
  if (r.error)
    return {
      estado: "invalida",
      motivo: /^[A-Z_]+$/.test(r.error.message) ? r.error.message : "DESCONOCIDO",
    };
  const { accesoId } = r.data as { accesoId: string };
  return { estado: "ok", accesoId };
}

export async function guardarMeta(
  supabase: Cliente,
  accesoId: string,
  config: MetaProfesional,
): Promise<string | null> {
  const r = await supabase.rpc("guardar_meta_profesional", {
    p_acceso: accesoId,
    p_config: config,
  });
  return r.error ? (/^[A-Z_]+$/.test(r.error.message) ? r.error.message : "DESCONOCIDO") : null;
}

export async function habilitarDeficit(
  supabase: Cliente,
  accesoId: string,
  habilitado: boolean,
): Promise<string | null> {
  const r = await supabase.rpc("habilitar_deficit_menor", {
    p_acceso: accesoId,
    p_habilitado: habilitado,
  });
  return r.error ? (/^[A-Z_]+$/.test(r.error.message) ? r.error.message : "DESCONOCIDO") : null;
}
