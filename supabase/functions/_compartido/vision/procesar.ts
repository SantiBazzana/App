// C-28 (D3, D8): un intento de análisis contra la base. Lo usan `analizar-foto` (primer intento,
// con el socio esperando) y `reintentar-analisis-ia` (la cola). Antes de llamar al modelo revalida
// con `reservar_analisis_ia` (consentimiento, cadena activa, IA habilitada); el análisis tiene que
// estar reclamado por quien llama.

import {
  analizarFoto,
  type CoincidenciaBase,
  type ProveedorVision,
} from "../../../../packages/shared/src/ia-fotos/analisis.ts";
import type { Database } from "../../../../packages/shared/src/database.types.ts";
import type { ClienteServicio } from "../clientes.ts";

export type AnalisisIa = Database["public"]["Tables"]["analisis_ia"]["Row"];
type Json = Database["public"]["Functions"]["registrar_resultado_analisis_ia"]["Args"]["p_respuesta"];

/** Los tipos generados no marcan como nulables los parámetros de RPC que aceptan null. */
function nulable(valor: string | null): string {
  return valor as string;
}

const BUCKET = "fotos-comida";

/** Códigos con los que la base rechaza la reserva o la revalidación. */
export const RECHAZOS_RESERVA: Readonly<Record<string, number>> = {
  FOTO_AJENA: 403,
  CADENA_INACTIVA: 403,
  IA_DESHABILITADA: 403,
  SIN_CONSENTIMIENTO: 403,
  CUOTA_AGOTADA: 429,
};

/** Código P0001 de un error de RPC, si es uno de los conocidos. */
export function codigoDeRechazo(error: { message?: string } | null): string | null {
  const mensaje = error?.message ?? "";
  return mensaje in RECHAZOS_RESERVA ? mensaje : null;
}

async function registrar(
  servicio: ClienteServicio,
  analisis: AnalisisIa,
  datos: {
    estado: "ok" | "error" | "reintentando";
    modelo: string | null;
    respuesta: unknown;
    tokensEntrada: number;
    tokensSalida: number;
    costoUsd: number;
    errorCodigo: string | null;
    proximoIntentoEn: Date | null;
  },
): Promise<AnalisisIa> {
  const { data, error } = await servicio.rpc("registrar_resultado_analisis_ia", {
    p_analisis: analisis.id,
    p_estado: datos.estado,
    p_modelo: nulable(datos.modelo),
    p_respuesta: (datos.respuesta ?? null) as Json,
    p_tokens_entrada: datos.tokensEntrada,
    p_tokens_salida: datos.tokensSalida,
    p_costo_usd: datos.costoUsd,
    p_error: nulable(datos.errorCodigo),
    p_proximo_intento_en: nulable(datos.proximoIntentoEn?.toISOString() ?? null),
  });
  if (error) throw error;
  return data as AnalisisIa;
}

/**
 * Corre un intento sobre un análisis ya reclamado y lo registra. Nunca deja el análisis reclamado:
 * termina en ok, en error o reintentando con la hora del próximo intento.
 */
export async function procesarAnalisis(
  servicio: ClienteServicio,
  analisis: AnalisisIa,
  proveedor: ProveedorVision,
): Promise<AnalisisIa> {
  // Revalidar: si el socio retiró el consentimiento o la cadena apagó la IA, no se llama al modelo.
  const { error: errorReserva } = await servicio.rpc("reservar_analisis_ia", {
    p_usuario: analisis.usuario_id,
    p_foto: analisis.foto_id,
  });
  const rechazo = codigoDeRechazo(errorReserva);
  if (errorReserva && !rechazo) throw errorReserva;
  if (rechazo) {
    return registrar(servicio, analisis, {
      estado: "error", modelo: null, respuesta: null, tokensEntrada: 0, tokensSalida: 0, costoUsd: 0,
      errorCodigo: rechazo, proximoIntentoEn: null,
    });
  }

  const { data: foto, error: errorFoto } = await servicio
    .from("foto_comida")
    .select("storage_path")
    .eq("id", analisis.foto_id)
    .maybeSingle();
  if (errorFoto) throw errorFoto;

  const resultado = await analizarFoto(analisis.intentos, {
    proveedor,
    ahora: () => new Date(),
    descargarFoto: async () => {
      if (!foto) return null;
      const { data, error } = await servicio.storage.from(BUCKET).download(foto.storage_path);
      if (error || !data) return null;
      return new Uint8Array(await data.arrayBuffer());
    },
    cruzar: async (nombres) => {
      const { data, error } = await servicio.rpc("cruzar_alimentos_ia", {
        p_usuario: analisis.usuario_id,
        p_gimnasio: analisis.gimnasio_id,
        p_nombres: [...nombres],
      });
      if (error) throw error;
      const coincidencias: (CoincidenciaBase | null)[] = nombres.map(() => null);
      for (const fila of data ?? []) {
        coincidencias[fila.orden - 1] = {
          alimentoId: fila.alimento_id,
          nombre: fila.nombre,
          kcal: Number(fila.kcal_100g),
          proteinas: Number(fila.proteinas_100g),
          carbohidratos: Number(fila.carbohidratos_100g),
          grasas: Number(fila.grasas_100g),
        };
      }
      return coincidencias;
    },
  });

  try {
    return await registrar(servicio, analisis, {
      estado: resultado.estado,
      modelo: resultado.modelo,
      respuesta: resultado.respuesta,
      tokensEntrada: resultado.tokensEntrada,
      tokensSalida: resultado.tokensSalida,
      costoUsd: resultado.costoUsd,
      errorCodigo: resultado.errorCodigo,
      proximoIntentoEn: resultado.proximoIntentoEn,
    });
  } catch (causa) {
    // La foto se borró mientras el modelo respondía: el análisis ya no está, pero el gasto ocurrió.
    if ((causa as { message?: string }).message === "ANALISIS_INEXISTENTE") {
      const { error } = await servicio.rpc("anotar_gasto_ia", {
        p_gimnasio: analisis.gimnasio_id,
        p_dia: analisis.dia_cadena,
        p_modelo: resultado.modelo,
        p_tokens_entrada: resultado.tokensEntrada,
        p_tokens_salida: resultado.tokensSalida,
        p_costo_usd: resultado.costoUsd,
      });
      if (error) throw error;
    }
    throw causa;
  }
}
