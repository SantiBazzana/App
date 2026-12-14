import { respuestaTutorSchema, TEXTO_AUTORIZACION_TUTOR, type VinculoTutor } from "@app/shared";
import { z } from "zod";
import { error, intentar, sinError, validar, type Respuesta, type Supabase } from "@/lib/invitaciones/nucleo";

/**
 * C-52: la autorización del tutor en el panel (mockups 12 a 14). La base decide quién puede (Jefe o
 * admin de una sede del socio) y cuenta los intentos fallidos de código.
 */

const resultadoSchema = z.object({ resultado: z.string() });
const socioSchema = z.object({ nombre: z.string(), apellido: z.string().nullable(), fechaNacimiento: z.string(), sedes: z.array(z.string()) });

export type SocioAAutorizar = z.infer<typeof socioSchema>;

function exigirOk(datos: unknown): unknown {
  const { resultado } = resultadoSchema.parse(datos);
  if (resultado !== "OK") throw error(resultado);
  return datos;
}

export function verCodigo(supabase: Supabase, gimnasioId: string, codigo: string): Promise<Respuesta<SocioAAutorizar>> {
  return intentar(async () =>
    socioSchema.parse(exigirOk(sinError(await supabase.rpc("ver_codigo_tutor", { p_gimnasio: gimnasioId, p_codigo: codigo })))),
  );
}

export function confirmarCodigo(
  supabase: Supabase,
  gimnasioId: string,
  codigo: string,
  firma: { nombre: string; vinculo: string; declara: boolean },
): Promise<Respuesta<null>> {
  return intentar(async () => {
    if (!firma.declara) throw error("FALTA_DECLARACION");
    const datos = validar(respuestaTutorSchema, firma);
    exigirOk(
      sinError(
        await supabase.rpc("confirmar_codigo_tutor", {
          p_gimnasio: gimnasioId,
          p_codigo: codigo,
          p_nombre: datos.nombre,
          p_vinculo: datos.vinculo,
          p_declara: true,
          p_version: TEXTO_AUTORIZACION_TUTOR.version,
        }),
      ),
    );
    return null;
  });
}

export interface AutorizacionDeSocio {
  tutor: string;
  vinculo: VinculoTutor;
  via: "email" | "recepcion";
  sede: string | null;
  otorgadaEn: string;
}

/** Las autorizaciones vigentes de los socios de la página que quien mira puede ver y revocar. */
export async function autorizacionesPorTutor(
  supabase: Supabase,
  gimnasioId: string,
  usuarios: readonly string[],
): Promise<Map<string, AutorizacionDeSocio>> {
  const autorizados = new Set(sinError(await supabase.rpc("socios_autorizados_por_tutor", { p_gimnasio: gimnasioId })));
  const filas = await Promise.all(
    usuarios
      .filter((u) => autorizados.has(u))
      .map(async (u) => {
        const [a] = sinError(await supabase.rpc("autorizacion_tutor_de_socio", { p_gimnasio: gimnasioId, p_socio: u }));
        return a?.vigente
          ? ([u, { tutor: a.tutor_nombre, vinculo: a.vinculo, via: a.via, sede: a.sede, otorgadaEn: a.otorgada_en }] as const)
          : null;
      }),
  );
  return new Map(filas.filter((f) => f !== null));
}

export function revocarDesdeElPanel(supabase: Supabase, gimnasioId: string, usuarioId: string): Promise<Respuesta<null>> {
  return intentar(async () => {
    sinError(await supabase.rpc("revocar_autorizacion_tutor", { p_gimnasio: gimnasioId, p_socio: usuarioId }));
    return null;
  });
}
