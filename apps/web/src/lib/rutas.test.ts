import { describe, expect, it } from "vitest";
import {
  abreLaPagina,
  destinoDeProfesional,
  destinoSeguro,
  esRutaDePlataforma,
  esRutaDeProfesional,
  esRutaPublica,
  slugDePanel,
  urlDeIngresoProfesional,
  urlDeLogin,
} from "./rutas";

describe("Requirement: El tutor de un menor responde sin cuenta (C-52)", () => {
  it.each(["/autorizar/abc", "/autorizar/revocar/abc", "/api/tutor/pedido"])(
    "%s es pública",
    (ruta) => {
      expect(esRutaPublica(ruta)).toBe(true);
    },
  );
  it.each(["/autorizar", "/api/tutor", "/api/tutor/pedido/x"])("%s no", (ruta) =>
    expect(esRutaPublica(ruta)).toBe(false),
  );
});

describe("Requirement: Acceso al panel de una cadena (C-35)", () => {
  it.each([
    ["/panel/norte", "norte"],
    ["/panel/norte/", "norte"],
    ["/panel/cadena-norte/socios/12", "cadena-norte"],
  ])("%s es del panel de %s", (ruta, slug) => expect(slugDePanel(ruta)).toBe(slug));

  it.each(["/panel", "/panel/", "/plataforma/norte", "/panelx/norte", "/"])(
    "%s no es el panel de una cadena",
    (ruta) => {
      expect(slugDePanel(ruta)).toBeNull();
    },
  );
});

describe("Requirement: Cadena activa (C-35)", () => {
  it.each([
    ["GET", {}],
    ["GET", { rsc: "1" }],
    ["GET", { accept: "text/html" }],
  ])("abrir la página (%s %o) la recuerda", (metodo, encabezados) => {
    expect(abreLaPagina(metodo, new Headers(encabezados))).toBe(true);
  });

  it.each([
    ["GET", { "next-router-prefetch": "1" }],
    ["GET", { "next-router-prefetch": "1", "next-router-segment-prefetch": "/_tree" }],
    ["GET", { "sec-purpose": "prefetch" }],
    ["GET", { purpose: "prefetch" }],
  ])("un prefetch (%s %o) no la cambia", (metodo, encabezados) => {
    expect(abreLaPagina(metodo, new Headers(encabezados))).toBe(false);
  });

  it.each([
    ["POST", { "next-action": "abc123" }],
    ["POST", {}],
  ])(
    "una server action (%s %o) no la toca: Next refrescaría la página entera",
    (metodo, encabezados) => {
      expect(abreLaPagina(metodo, new Headers(encabezados))).toBe(false);
    },
  );
});

describe("Requirement: Rutas protegidas del panel web", () => {
  it.each([
    "/login",
    "/recuperar-clave",
    "/invitacion/ABCD2345",
    "/compartido/token123",
    "/m/K7P2QX9MHT4W",
    "/privacidad",
    "/terminos",
  ])("%s es pública", (ruta) => expect(esRutaPublica(ruta)).toBe(true));

  it.each(["/", "/panel", "/panel/socios", "/loginx", "/invitacion", "/m/", "/maquinas"])(
    "%s exige sesión",
    (ruta) => {
      expect(esRutaPublica(ruta)).toBe(false);
    },
  );

  it("Ruta protegida sin sesión: va a /login recordando a dónde volver", () => {
    expect(urlDeLogin("/panel", "")).toBe("/login?siguiente=%2Fpanel");
    expect(urlDeLogin("/panel/socios", "?pagina=2")).toBe(
      "/login?siguiente=%2Fpanel%2Fsocios%3Fpagina%3D2",
    );
    expect(urlDeLogin("/", "")).toBe("/login");
  });

  it("después del ingreso vuelve solo a rutas internas (sin redirecciones abiertas)", () => {
    expect(destinoSeguro("/panel/socios?pagina=2")).toBe("/panel/socios?pagina=2");
    expect(destinoSeguro(null)).toBe("/panel");
    expect(destinoSeguro("https://otro-sitio.test")).toBe("/panel");
    expect(destinoSeguro("//otro-sitio.test")).toBe("/panel");
    expect(destinoSeguro("/\\otro-sitio.test")).toBe("/panel");
    expect(destinoSeguro("/login")).toBe("/panel");
  });
});

describe("Requirement: Acceso exclusivo del superadministrador (C-08)", () => {
  it.each(["/plataforma", "/plataforma/registro", "/plataforma/cadenas/x/alta"])(
    "%s es del panel de plataforma",
    (ruta) => {
      expect(esRutaDePlataforma(ruta)).toBe(true);
    },
  );
  it.each(["/panel", "/plataformas", "/login"])("%s no lo es", (ruta) => {
    expect(esRutaDePlataforma(ruta)).toBe(false);
  });
});

describe("Requirement: El profesional entra con un código, sin contraseña (C-33)", () => {
  it.each(["/profesional/ingreso", "/profesional/invitacion/abc", "/api/profesional/invitar"])("%s es pública", (ruta) =>
    expect(esRutaPublica(ruta)).toBe(true),
  );
  it.each([
    "/profesional",
    "/profesional/socio/abc",
    "/profesional/invitacion",
    "/profesional/ingreso/x",
  ])("%s exige sesión", (ruta) => expect(esRutaPublica(ruta)).toBe(false));

  it.each([
    ["/profesional", true],
    ["/profesional/socio/abc", true],
    ["/profesionales", false],
    ["/panel/profesional", false],
  ])("%s ¿es del profesional? %s", (ruta, esperado) =>
    expect(esRutaDeProfesional(ruta)).toBe(esperado),
  );

  it("a dónde volver: solo rutas del profesional", () => {
    expect(destinoDeProfesional("/profesional/socio/abc?desde=2026-12-01")).toBe(
      "/profesional/socio/abc?desde=2026-12-01",
    );
    expect(destinoDeProfesional("/profesional/invitacion/tok")).toBe("/profesional/invitacion/tok");
    for (const malo of [
      null,
      "",
      "/panel",
      "//sitio.test",
      "https://sitio.test",
      "/profesional/\\sitio",
      "/profesional/ingreso",
      "/profesionalx",
    ]) {
      expect(destinoDeProfesional(malo)).toBe("/profesional");
    }
  });

  it("el ingreso del profesional recuerda a dónde volver", () => {
    expect(urlDeIngresoProfesional("/profesional/invitacion/tok", "")).toBe(
      "/profesional/ingreso?siguiente=%2Fprofesional%2Finvitacion%2Ftok",
    );
    expect(urlDeIngresoProfesional("/profesional", "")).toBe("/profesional/ingreso");
  });
});
