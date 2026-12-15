import { errorInformeSchema, type CodigoErrorInforme, type PedidoInforme } from "@app/shared";
import { t } from "@/i18n/t";
import { CLAVE_PUBLICA, supabase, URL_SUPABASE } from "@/lib/supabase";

/**
 * Informe PDF del socio (C-32). El archivo llega en la respuesta y no queda guardado en el servidor;
 * las reglas (consentimiento, edad, rango, tope) las aplica la función.
 */
export type ResultadoInforme = { ok: true; pdf: Uint8Array<ArrayBuffer> } | { ok: false; mensaje: string };

function mensajeDeError(codigo: CodigoErrorInforme | undefined): string {
  switch (codigo) {
    case "SIN_DATOS":
    case "DEMASIADOS_PEDIDOS":
    case "RANGO_INVALIDO":
      return t(`compartir.informe.errores.${codigo}`);
    case "SIN_CONSENTIMIENTO":
    case "REQUIERE_AUTORIZACION_TUTOR":
    case "FALTA_FECHA_NACIMIENTO":
    case "NO_ES_MIEMBRO":
      return t(`compartir.errores.${codigo}`);
    default:
      return t("compartir.errores.generico");
  }
}

export async function generarInforme(gimnasioId: string, pedido: PedidoInforme): Promise<ResultadoInforme> {
  const jwt = (await supabase.auth.getSession()).data.session?.access_token;
  if (!jwt) return { ok: false, mensaje: t("compartir.errores.generico") };
  try {
    const r = await fetch(`${URL_SUPABASE}/functions/v1/generar-informe`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: CLAVE_PUBLICA, authorization: `Bearer ${jwt}` },
      body: JSON.stringify({ gimnasioId, ...pedido }),
    });
    if (r.ok) return { ok: true, pdf: new Uint8Array(await r.arrayBuffer()) };
    const cuerpo = errorInformeSchema.safeParse(await r.json().catch(() => null));
    return { ok: false, mensaje: mensajeDeError(cuerpo.success ? cuerpo.data.error.codigo : undefined) };
  } catch {
    return { ok: false, mensaje: t("compartir.sinConexion") };
  }
}
