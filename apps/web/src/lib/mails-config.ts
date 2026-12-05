import { crearEnviadorMailpit, crearEnviadorResend, type EnviadorDeMails } from "@app/shared";

/**
 * Elección del proveedor de mails a partir del entorno (design D10). Función pura: la usa `mails.ts`
 * (solo servidor) con `process.env` y los tests con un entorno armado a mano.
 * En producción falla cerrado: sin Resend configurado no se manda nada.
 */

export type Entorno = Readonly<Record<string, string | undefined>>;
type Fetch = (url: string, init: RequestInit) => Promise<Response>;
type Configuracion = { ok: true; valor: EnviadorDeMails } | { ok: false; error: "MAILS_SIN_CONFIGURAR" };

const MAILPIT_LOCAL = "http://127.0.0.1:54324";
const REMITENTE_LOCAL = "Plataforma (desarrollo) <no-responder@ejemplo.test>";

export function configurarEnviador(entorno: Entorno, pedir?: Fetch): Configuracion {
  const produccion = entorno.NODE_ENV === "production";
  const proveedor = entorno.MAIL_PROVEEDOR ?? (produccion ? "resend" : "mailpit");
  const fallo = { ok: false, error: "MAILS_SIN_CONFIGURAR" } as const;

  if (proveedor === "resend") {
    const clave = entorno.RESEND_API_KEY;
    const remitente = entorno.MAIL_REMITENTE;
    if (!clave || !remitente) return fallo;
    return { ok: true, valor: crearEnviadorResend({ clave, remitente, ...(pedir ? { fetch: pedir } : {}) }) };
  }
  if (proveedor === "mailpit" && !produccion) {
    return {
      ok: true,
      valor: crearEnviadorMailpit({
        url: entorno.MAILPIT_URL ?? MAILPIT_LOCAL,
        remitente: entorno.MAIL_REMITENTE ?? REMITENTE_LOCAL,
        ...(pedir ? { fetch: pedir } : {}),
      }),
    };
  }
  return fallo;
}

/** URL pública del panel (enlaces de los mails y del QR). Vacía en producción si falta la variable. */
export function urlDelSitio(entorno: Entorno): string {
  const url = entorno.NEXT_PUBLIC_SITIO_URL ?? (entorno.NODE_ENV === "production" ? "" : "http://localhost:3000");
  return url.replace(/\/+$/, "");
}
