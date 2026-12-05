/**
 * Servicio de mails transaccionales (spec mails-transaccionales, design D10).
 * Solo `fetch`: sirve en Node (panel web, CLI) y en Deno (Edge Functions, C-52).
 * Las claves se reciben por parámetro: este módulo nunca lee variables de entorno.
 */

export interface Mail {
  para: string;
  asunto: string;
  html: string;
  texto: string;
}

export type ResultadoEnvio = { ok: true; id: string } | { ok: false; error: string };

export interface EnviadorDeMails {
  /** Un resultado por mail, en el mismo orden. Nunca lanza: los errores vuelven por mail. */
  enviar(mails: Mail[]): Promise<ResultadoEnvio[]>;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

const TANDA_RESEND = 100;

function mensajeDeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return (await respuesta.json()) as unknown;
  } catch {
    return null;
  }
}

/** Resend, con su API batch (hasta 100 mails por pedido). */
export function crearEnviadorResend(opciones: { clave: string; remitente: string; fetch?: Fetch }): EnviadorDeMails {
  const pedir = opciones.fetch ?? fetch;
  return {
    async enviar(mails) {
      const resultados: ResultadoEnvio[] = [];
      for (let i = 0; i < mails.length; i += TANDA_RESEND) {
        const tanda = mails.slice(i, i + TANDA_RESEND);
        try {
          const respuesta = await pedir("https://api.resend.com/emails/batch", {
            method: "POST",
            headers: { Authorization: `Bearer ${opciones.clave}`, "Content-Type": "application/json" },
            body: JSON.stringify(
              tanda.map((m) => ({ from: opciones.remitente, to: [m.para], subject: m.asunto, html: m.html, text: m.texto })),
            ),
          });
          const cuerpo = await leerJson(respuesta);
          if (!respuesta.ok) {
            const mensaje =
              typeof cuerpo === "object" && cuerpo !== null && "message" in cuerpo && typeof cuerpo.message === "string"
                ? cuerpo.message
                : `Resend respondió ${respuesta.status}`;
            resultados.push(...tanda.map((): ResultadoEnvio => ({ ok: false, error: mensaje })));
            continue;
          }
          const datos =
            typeof cuerpo === "object" && cuerpo !== null && "data" in cuerpo && Array.isArray(cuerpo.data) ? cuerpo.data : [];
          tanda.forEach((_, j) => {
            const fila: unknown = datos[j];
            const id = typeof fila === "object" && fila !== null && "id" in fila && typeof fila.id === "string" ? fila.id : "";
            resultados.push(id ? { ok: true, id } : { ok: false, error: "Resend no devolvió un id" });
          });
        } catch (error) {
          resultados.push(...tanda.map((): ResultadoEnvio => ({ ok: false, error: mensajeDeError(error) })));
        }
      }
      return resultados;
    },
  };
}

/** Capturador de mails de `supabase start` (Mailpit): los mails se ven en su página web local. */
export function crearEnviadorMailpit(opciones: { url: string; remitente: string; fetch?: Fetch }): EnviadorDeMails {
  const pedir = opciones.fetch ?? fetch;
  const base = opciones.url.replace(/\/+$/, "");
  return {
    async enviar(mails) {
      const resultados: ResultadoEnvio[] = [];
      for (const m of mails) {
        try {
          const respuesta = await pedir(`${base}/api/v1/send`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              From: { Email: opciones.remitente },
              To: [{ Email: m.para }],
              Subject: m.asunto,
              HTML: m.html,
              Text: m.texto,
            }),
          });
          if (!respuesta.ok) {
            resultados.push({ ok: false, error: `Mailpit respondió ${respuesta.status}` });
            continue;
          }
          const cuerpo = await leerJson(respuesta);
          const id = typeof cuerpo === "object" && cuerpo !== null && "ID" in cuerpo && typeof cuerpo.ID === "string" ? cuerpo.ID : "mailpit";
          resultados.push({ ok: true, id });
        } catch (error) {
          resultados.push({ ok: false, error: mensajeDeError(error) });
        }
      }
      return resultados;
    },
  };
}

/** Para tests: guarda los mails en memoria. */
export function crearEnviadorEnMemoria(): EnviadorDeMails & { enviados: Mail[] } {
  const enviados: Mail[] = [];
  return {
    enviados,
    async enviar(mails) {
      return mails.map((m): ResultadoEnvio => {
        enviados.push(m);
        return { ok: true, id: `memoria-${enviados.length}` };
      });
    },
  };
}
