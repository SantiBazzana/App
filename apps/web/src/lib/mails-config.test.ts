import { describe, expect, it } from "vitest";
import { configurarEnviador, urlDelSitio } from "./mails-config";

const respuestaOk = () => Promise.resolve(new Response(JSON.stringify({ ID: "m1", data: [{ id: "r1" }] }), { status: 200 }));

describe("Elección del proveedor de mails (design D10)", () => {
  it("en desarrollo, sin variables, usa Mailpit en el puerto local", async () => {
    const llamadas: string[] = [];
    const r = configurarEnviador({ NODE_ENV: "development" }, (url) => {
      llamadas.push(url);
      return respuestaOk();
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    await r.valor.enviar([{ para: "a@ejemplo.test", asunto: "x", html: "<p>x</p>", texto: "x" }]);
    expect(llamadas).toEqual(["http://127.0.0.1:54324/api/v1/send"]);
  });

  it("respeta MAILPIT_URL (otra base local)", async () => {
    const llamadas: string[] = [];
    const r = configurarEnviador({ NODE_ENV: "development", MAILPIT_URL: "http://127.0.0.1:54424" }, (url) => {
      llamadas.push(url);
      return respuestaOk();
    });
    if (!r.ok) throw new Error("debería configurarse");
    await r.valor.enviar([{ para: "a@ejemplo.test", asunto: "x", html: "x", texto: "x" }]);
    expect(llamadas[0]).toBe("http://127.0.0.1:54424/api/v1/send");
  });

  it("con Resend y su clave, usa la API batch", async () => {
    const llamadas: string[] = [];
    const r = configurarEnviador(
      { NODE_ENV: "production", MAIL_PROVEEDOR: "resend", RESEND_API_KEY: "re_prueba", MAIL_REMITENTE: "Plataforma <no-responder@ejemplo.test>" },
      (url) => {
        llamadas.push(url);
        return respuestaOk();
      },
    );
    if (!r.ok) throw new Error("debería configurarse");
    await r.valor.enviar([{ para: "a@ejemplo.test", asunto: "x", html: "x", texto: "x" }]);
    expect(llamadas).toEqual(["https://api.resend.com/emails/batch"]);
  });

  it("en producción falla cerrado: sin clave o sin remitente no manda nada", () => {
    expect(configurarEnviador({ NODE_ENV: "production" })).toEqual({ ok: false, error: "MAILS_SIN_CONFIGURAR" });
    expect(configurarEnviador({ NODE_ENV: "production", RESEND_API_KEY: "re_x" })).toEqual({ ok: false, error: "MAILS_SIN_CONFIGURAR" });
  });

  it("en producción no acepta Mailpit", () => {
    expect(configurarEnviador({ NODE_ENV: "production", MAIL_PROVEEDOR: "mailpit" })).toEqual({
      ok: false,
      error: "MAILS_SIN_CONFIGURAR",
    });
  });

  it("un proveedor desconocido no se configura", () => {
    expect(configurarEnviador({ NODE_ENV: "development", MAIL_PROVEEDOR: "otro" }).ok).toBe(false);
  });
});

describe("URL pública del sitio", () => {
  it("usa NEXT_PUBLIC_SITIO_URL sin la barra final", () => {
    expect(urlDelSitio({ NODE_ENV: "production", NEXT_PUBLIC_SITIO_URL: "https://sitio.ejemplo.test/" })).toBe("https://sitio.ejemplo.test");
  });
  it("en desarrollo cae en localhost:3000", () => {
    expect(urlDelSitio({ NODE_ENV: "development" })).toBe("http://localhost:3000");
  });
  it("en producción sin variable queda vacía (las acciones que la necesitan fallan)", () => {
    expect(urlDelSitio({ NODE_ENV: "production" })).toBe("");
  });
});
