import { tokensClaro } from "@app/ui-tokens";
import { describe, expect, it, vi } from "vitest";
import { crearEnviadorEnMemoria, crearEnviadorMailpit, crearEnviadorResend, type Mail } from "./enviador";
import { mailBienvenidaJefe, mailInvitacionProfesional, mailInvitacionSocio, mailSumadoAlEquipo, type MarcaDeMail } from "./plantillas";

const marca: MarcaDeMail = {
  nombreCadena: "Cadena Norte",
  nombreApp: "Norte Fit",
  colorAcento: "#ff7a3d",
  logoUrl: "https://ejemplo.test/marcas/logo.png",
};
const mail: Mail = { para: "ana@ejemplo.test", asunto: "Hola", html: "<p>Hola</p>", texto: "Hola" };

describe("plantillas (spec mails-transaccionales)", () => {
  const invitacion = () =>
    mailInvitacionSocio({
      marca,
      nombre: "Ana",
      email: "ana@ejemplo.test",
      codigo: "CN7KQ4WP",
      url: "https://sitio.ejemplo.test/invitacion/CN7KQ4WP",
      venceEn: new Date("2027-01-04T15:00:00Z"),
    });

  it("invitación con la marca de la cadena: saludo, app, logo, código y botón con el acento", () => {
    const m = invitacion();
    expect(m.asunto).toBe("Cadena Norte te invita a Norte Fit");
    expect(m.html).toContain("Hola, Ana");
    expect(m.html).toContain("Norte Fit");
    expect(m.html).toContain('src="https://ejemplo.test/marcas/logo.png"');
    expect(m.html).toContain("CN7KQ4WP");
    expect(m.html).toContain('href="https://sitio.ejemplo.test/invitacion/CN7KQ4WP"');
    expect(m.html).toContain("background:#ff7a3d");
    expect(m.html).toContain("4 de enero de 2027");
  });

  it("los neutros salen de los tokens del tema claro y el texto del botón tiene contraste", () => {
    const m = invitacion();
    expect(m.html).toContain(tokensClaro.colorSurface);
    expect(m.html).toContain(tokensClaro.colorText);
    expect(m.html).toContain("color:#0e0f11"); // texto oscuro sobre el naranja
  });

  it("versión en texto plano con lo mismo", () => {
    const m = invitacion();
    expect(m.texto).toContain("Hola, Ana");
    expect(m.texto).toContain("CN7KQ4WP");
    expect(m.texto).toContain("https://sitio.ejemplo.test/invitacion/CN7KQ4WP");
    expect(m.texto).not.toContain("<");
  });

  it("escapa todo lo que cargan personas (nombre con HTML)", () => {
    const m = mailInvitacionSocio({
      marca: { ...marca, nombreCadena: 'Gym "<script>"', nombreApp: "A&B" },
      nombre: "<b>Ana</b>",
      email: "ana@ejemplo.test",
      codigo: "CN7KQ4WP",
      url: "https://sitio.ejemplo.test/invitacion/CN7KQ4WP",
      venceEn: new Date("2027-01-04T15:00:00Z"),
    });
    expect(m.html).toContain("Hola, &lt;b&gt;Ana&lt;/b&gt;");
    expect(m.html).not.toContain("<script>");
    expect(m.html).toContain("A&amp;B");
  });

  it("cadena sin logo: muestra el nombre de la app en texto", () => {
    const m = mailInvitacionSocio({
      marca: { ...marca, logoUrl: null },
      nombre: "Ana",
      email: "ana@ejemplo.test",
      codigo: "CN7KQ4WP",
      url: "https://sitio.ejemplo.test/invitacion/CN7KQ4WP",
      venceEn: new Date("2027-01-04T15:00:00Z"),
    });
    expect(m.html).not.toContain("<img");
    expect(m.html).toContain("Norte Fit");
  });

  it("acento inválido: usa el de la plataforma", () => {
    const m = mailBienvenidaJefe({ marca: { ...marca, colorAcento: null }, nombre: "Jefa", url: "https://sitio.ejemplo.test/recuperar-clave" });
    expect(m.html).toContain(`background:${tokensClaro.brandAccent}`);
    expect(m.asunto).toBe("Ya sos Jefe de Administradores de Cadena Norte");
    expect(m.html).toContain("Crear mi contraseña");
    expect(m.texto).toContain("https://sitio.ejemplo.test/recuperar-clave");
  });

  it("aviso al equipo (C-36): rol y sede, crear contraseña si la cuenta es nueva", () => {
    const nueva = mailSumadoAlEquipo({ marca, nombre: "Laura", rol: "entrenador", sede: "Centro", url: "https://sitio.ejemplo.test/recuperar-clave?email=x", cuentaNueva: true });
    expect(nueva.asunto).toBe("Te sumaron al equipo de Cadena Norte");
    expect(nueva.html).toContain("Hola, Laura");
    expect(nueva.html).toContain("entrenador en Centro");
    expect(nueva.html).toContain("Crear mi contraseña");
    expect(nueva.texto).toContain("https://sitio.ejemplo.test/recuperar-clave?email=x");

    const existente = mailSumadoAlEquipo({ marca, nombre: "<b>Ana</b>", rol: "admin_sede", sede: "Norte", url: "https://sitio.ejemplo.test/panel", cuentaNueva: false });
    expect(existente.html).toContain("admin de sede en Norte");
    expect(existente.html).toContain("Ir al panel");
    expect(existente.html).not.toContain("<b>Ana</b>");
  });
});

describe("enviadores (spec mails-transaccionales: proveedor intercambiable)", () => {
  it("en memoria guarda los mails y responde ok", async () => {
    const enviador = crearEnviadorEnMemoria();
    expect(await enviador.enviar([mail])).toEqual([{ ok: true, id: "memoria-1" }]);
    expect(enviador.enviados).toEqual([mail]);
  });

  it("Resend: usa la API batch con la clave y el remitente, de a 100", async () => {
    const llamados: { url: string; init: RequestInit }[] = [];
    const fetchFalso = vi.fn(async (url: string, init: RequestInit) => {
      llamados.push({ url, init });
      const cuerpo = JSON.parse(String(init.body)) as unknown[];
      return new Response(JSON.stringify({ data: cuerpo.map((_, i) => ({ id: `r${i}` })) }), { status: 200 });
    });
    const enviador = crearEnviadorResend({ clave: "re_prueba", remitente: "Plataforma <no-responder@ejemplo.test>", fetch: fetchFalso });
    const resultados = await enviador.enviar(Array.from({ length: 150 }, () => mail));
    expect(llamados).toHaveLength(2);
    expect(llamados[0]?.url).toBe("https://api.resend.com/emails/batch");
    expect((llamados[0]?.init.headers as Record<string, string>).Authorization).toBe("Bearer re_prueba");
    const primero = (JSON.parse(String(llamados[0]?.init.body)) as Record<string, unknown>[])[0];
    expect(primero).toEqual({ from: "Plataforma <no-responder@ejemplo.test>", to: ["ana@ejemplo.test"], subject: "Hola", html: "<p>Hola</p>", text: "Hola" });
    expect(resultados).toHaveLength(150);
    expect(resultados.every((r) => r.ok)).toBe(true);
  });

  it("Resend: si la tanda falla, todas sus filas vuelven con el error", async () => {
    const enviador = crearEnviadorResend({
      clave: "re_prueba",
      remitente: "x@ejemplo.test",
      fetch: async () => new Response(JSON.stringify({ message: "Dominio sin verificar" }), { status: 403 }),
    });
    expect(await enviador.enviar([mail, mail])).toEqual([
      { ok: false, error: "Dominio sin verificar" },
      { ok: false, error: "Dominio sin verificar" },
    ]);
  });

  it("Mailpit: un pedido por mail a /api/v1/send; una falla no corta las demás", async () => {
    let n = 0;
    const urls: string[] = [];
    const enviador = crearEnviadorMailpit({
      url: "http://127.0.0.1:54324",
      remitente: "plataforma@ejemplo.test",
      fetch: async (url: string, init: RequestInit) => {
        urls.push(url);
        n += 1;
        if (n === 1) return new Response("caído", { status: 500 });
        const cuerpo = JSON.parse(String(init.body)) as { To: { Email: string }[] };
        return new Response(JSON.stringify({ ID: `m-${cuerpo.To[0]?.Email}` }), { status: 200 });
      },
    });
    expect(await enviador.enviar([mail, mail])).toEqual([
      { ok: false, error: "Mailpit respondió 500" },
      { ok: true, id: "m-ana@ejemplo.test" },
    ]);
    expect(urls[0]).toBe("http://127.0.0.1:54324/api/v1/send");
  });

  it("un error de red se informa por mail, sin lanzar", async () => {
    const enviador = crearEnviadorMailpit({
      url: "http://127.0.0.1:54324",
      remitente: "plataforma@ejemplo.test",
      fetch: async () => {
        throw new Error("ECONNREFUSED");
      },
    });
    expect(await enviador.enviar([mail])).toEqual([{ ok: false, error: "ECONNREFUSED" }]);
  });
});

describe("mail de invitación a un profesional (spec mails-transaccionales, C-33)", () => {
  const datos = {
    marca,
    nombreSocio: "Ana",
    ve: "comidas y agua, peso corporal y medidas corporales",
    puede: "editar tus metas",
    dias: 90,
    url: "https://sitio.ejemplo.test/profesional/invitacion/tok",
    venceEn: new Date("2026-12-22T15:00:00Z"),
  };

  it("dice quién invita, qué podrá ver y hacer, hasta cuándo, y tiene el botón con el acento", () => {
    const m = mailInvitacionProfesional(datos);
    expect(m.asunto).toBe("Ana te invitó a ver su registro en Norte Fit");
    expect(m.html).toContain("Ana te invitó");
    expect(m.html).toContain("comidas y agua, peso corporal y medidas corporales");
    expect(m.html).toContain("editar tus metas");
    expect(m.html).toContain("90 días");
    expect(m.html).toContain('href="https://sitio.ejemplo.test/profesional/invitacion/tok"');
    expect(m.html).toContain("#ff7a3d");
    expect(m.texto).toContain("https://sitio.ejemplo.test/profesional/invitacion/tok");
    expect(m.texto).toContain("sin contraseña");
  });

  it("no lleva datos de salud ni de nutrición en el asunto", () => {
    expect(mailInvitacionProfesional(datos).asunto).not.toMatch(/comidas|peso|medidas|kcal/i);
  });

  it("escapa el nombre cargado por la persona", () => {
    const m = mailInvitacionProfesional({ ...datos, nombreSocio: "<b>Ana</b>" });
    expect(m.html).not.toContain("<b>Ana</b>");
    expect(m.html).toContain("&lt;b&gt;Ana&lt;/b&gt;");
  });

  it("sin permiso de edición dice que solo puede mirar", () => {
    expect(mailInvitacionProfesional({ ...datos, puede: "solo mirar" }).html).toContain("solo mirar");
  });
});
