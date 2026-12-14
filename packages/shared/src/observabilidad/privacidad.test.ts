import { describe, expect, it } from "vitest";
import { filtrarEvento, filtrarMigaja } from "./privacidad";

// C-26 (D5, spec observabilidad-de-errores): qué sale de la app y del panel hacia Sentry.
describe("filtrarEvento", () => {
  it("tapa el token de los enlaces del tutor, que va en la ruta (C-52)", () => {
    const url = (u: string) => filtrarEvento({ request: { url: u } }).request?.url;
    expect(url("https://sitio.test/autorizar/AbC-123_x?y=1")).toBe("https://sitio.test/autorizar/[token]");
    expect(url("/autorizar/revocar/AbC-123_x")).toBe("/autorizar/revocar/[token]");
    expect(url("https://sitio.test/terminos")).toBe("https://sitio.test/terminos");
  });

  it("deja a la persona solo con su id", () => {
    const evento = filtrarEvento({
      user: { id: "u-1", email: "socio@ejemplo.test", username: "Socio", ip_address: "10.0.0.1" },
    });
    expect(evento.user).toEqual({ id: "u-1" });
  });

  it("saca el cuerpo, los encabezados, las cookies y los parámetros del pedido", () => {
    const evento = filtrarEvento({
      request: {
        url: "https://panel.ejemplo.com/plataforma?email=socio%40ejemplo.test",
        method: "POST",
        data: { alimento: "Banana", gramos: 120 },
        query_string: "email=socio@ejemplo.test",
        headers: { authorization: "Bearer x" },
        cookies: { sb: "token" },
      },
    });
    expect(evento.request).toEqual({ url: "https://panel.ejemplo.com/plataforma", method: "POST" });
  });

  it("no manda datos extra ni contextos que no sean técnicos", () => {
    const evento = filtrarEvento({
      extra: { comida: { kcal: 540, proteinas: 30 } },
      contexts: { os: { name: "iOS" }, app: { app_version: "1.0.0" }, comida: { kcal: 540 } },
    });
    expect(evento.extra).toBeUndefined();
    expect(evento.contexts).toEqual({ os: { name: "iOS" }, app: { app_version: "1.0.0" } });
  });

  it("tapa los emails en los mensajes de error", () => {
    const evento = filtrarEvento({
      message: "No se pudo invitar a socio@ejemplo.test",
      exception: { values: [{ type: "Error", value: "Falló el canje de otra.persona@ejemplo.test" }] },
    });
    expect(evento.message).toBe("No se pudo invitar a [email]");
    expect(evento.exception?.values?.[0]?.value).toBe("Falló el canje de [email]");
  });

  it("filtra también las migajas que vienen dentro del evento", () => {
    const evento = filtrarEvento({
      breadcrumbs: [{ category: "fetch", data: { url: "https://x.supabase.co/rest/v1/registro_comida?gramos=eq.120", method: "POST", status_code: 400, body: "{}" } }],
    });
    expect(evento.breadcrumbs).toEqual([
      { category: "fetch", data: { url: "https://x.supabase.co/rest/v1/registro_comida", method: "POST", status_code: 400 } },
    ]);
  });

  it("no cambia el evento original", () => {
    const original = { user: { id: "u-1", email: "a@ejemplo.test" } };
    filtrarEvento(original);
    expect(original.user.email).toBe("a@ejemplo.test");
  });
});

describe("filtrarMigaja", () => {
  it("de un pedido HTTP deja solo método, estado y URL sin parámetros", () => {
    expect(
      filtrarMigaja({ category: "xhr", data: { url: "/rest/v1/meta_nutricional?kcal=eq.2500", method: "GET", status_code: 200, response: "[...]" } }),
    ).toEqual({ category: "xhr", data: { url: "/rest/v1/meta_nutricional", method: "GET", status_code: 200 } });
  });

  it("de las demás saca los datos y tapa los emails del mensaje", () => {
    expect(filtrarMigaja({ category: "console", message: "hola socio@ejemplo.test", data: { arguments: ["Banana"] } })).toEqual({
      category: "console",
      message: "hola [email]",
    });
  });

  it("descarta las migajas de la consola de depuración con datos de la pantalla", () => {
    expect(filtrarMigaja({ category: "ui.input", message: "Banana 120 g" })).toBeNull();
  });
});

it("tapa el token de un enlace compartido (C-31)", () => {
  const url = "https://panel.ejemplo.test/compartido/abcDEF-123_x?x=1";
  expect(filtrarEvento({ request: { url } }).request?.url).toBe("https://panel.ejemplo.test/compartido/[token]");
});
