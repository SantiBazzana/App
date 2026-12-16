import { aplicarMarca, tokensClaro } from "@app/ui-tokens";
import type { Mail } from "./enviador";
import { textosMail } from "./textos.es-AR";

/**
 * Plantillas de los mails con la marca de la cadena (spec mails-transaccionales, design D10).
 * Los mails no admiten variables CSS: los neutros salen de los tokens del tema claro (regla dura 9)
 * y el acento, de la marca de la cadena. Todo texto cargado por personas se escapa.
 */

export interface MarcaDeMail {
  nombreCadena: string;
  nombreApp: string | null;
  colorAcento: string | null;
  logoUrl: string | null;
}

export type ContenidoMail = Omit<Mail, "para">;

const t = tokensClaro;

export function escaparHtml(texto: string): string {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function colores(acento: string | null): { fondo: string; texto: string } {
  const marca = acento ? aplicarMarca(t, acento, "claro") : null;
  if (marca?.ok) return { fondo: marca.valor.tokens.brandAccent, texto: marca.valor.tokens.brandOnAccent };
  return { fondo: t.brandAccent, texto: t.brandOnAccent };
}

function fecha(valor: Date): string {
  return new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Argentina/Buenos_Aires",
  }).format(valor);
}

const nombreApp = (marca: MarcaDeMail) => marca.nombreApp ?? marca.nombreCadena;

/** Esqueleto común: cabecera con la marca, cuerpo y pie. `cuerpo` ya viene escapado. */
function armar(marca: MarcaDeMail, cuerpo: string, pie: string): string {
  const { fondo } = colores(marca.colorAcento);
  const app = escaparHtml(nombreApp(marca));
  const logo = marca.logoUrl
    ? `<img src="${escaparHtml(marca.logoUrl)}" alt="${app}" width="40" height="40" style="display:block;border-radius:6px">`
    : "";
  return `<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:32px 16px;background:${t.colorSurface2};font-family:${escaparHtml(t.fontSans)};color:${t.colorText}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${t.colorSurface};border:1px solid ${t.colorBorder};border-radius:14px">
<tr><td style="padding:24px;border-bottom:4px solid ${fondo}">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>${logo ? `<td style="padding-right:12px">${logo}</td>` : ""}<td style="font-size:18px;font-weight:700">${app}</td></tr></table>
</td></tr>
<tr><td style="padding:24px;font-size:16px;line-height:1.45">${cuerpo}</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid ${t.colorBorder};font-size:12px;color:${t.colorTextSubtle}">${escaparHtml(pie)}</td></tr>
</table></td></tr></table></body></html>`;
}

function boton(marca: MarcaDeMail, url: string, texto: string): string {
  const c = colores(marca.colorAcento);
  return `<p style="margin:24px 0"><a href="${escaparHtml(url)}" style="display:block;text-align:center;padding:14px 20px;border-radius:10px;font-weight:600;text-decoration:none;background:${c.fondo};color:${c.texto}">${escaparHtml(texto)}</a></p>`;
}

export function mailInvitacionSocio(datos: {
  marca: MarcaDeMail;
  nombre: string;
  email: string;
  codigo: string;
  url: string;
  venceEn: Date;
}): ContenidoMail {
  const x = textosMail.invitacion;
  const { marca } = datos;
  const app = nombreApp(marca);
  const e = escaparHtml;
  const cuerpo = [
    `<p style="margin:0 0 16px;font-size:18px;font-weight:700">${e(x.saludo(datos.nombre))}</p>`,
    `<p style="margin:0 0 16px">${e(x.intro(marca.nombreCadena, app))}</p>`,
    `<ol style="margin:0 0 16px;padding-left:20px"><li>${e(x.paso1(app))}</li><li>${e(x.paso2(datos.email))}</li><li>${e(x.paso3)}</li></ol>`,
    `<p style="margin:0;padding:12px;text-align:center;border-radius:10px;background:${t.colorSurface2};font-family:${e(t.fontMono)};font-size:22px;font-weight:700;letter-spacing:0.14em">${e(datos.codigo)}</p>`,
    boton(marca, datos.url, x.boton),
    `<p style="margin:0;font-size:14px;color:${t.colorTextMuted}">${e(x.vence(fecha(datos.venceEn)))}</p>`,
  ].join("\n");
  return {
    asunto: x.asunto(marca.nombreCadena, app),
    html: armar(marca, cuerpo, x.pie(marca.nombreCadena)),
    texto: [
      x.saludo(datos.nombre),
      "",
      x.intro(marca.nombreCadena, app),
      "",
      `1. ${x.paso1(app)}`,
      `2. ${x.paso2(datos.email)}`,
      `3. ${x.paso3} ${datos.codigo}`,
      "",
      `${x.boton}: ${datos.url}`,
      "",
      x.vence(fecha(datos.venceEn)),
      "",
      x.pie(marca.nombreCadena),
    ].join("\n"),
  };
}

export function mailBienvenidaJefe(datos: { marca: MarcaDeMail; nombre: string; url: string }): ContenidoMail {
  const x = textosMail.bienvenidaJefe;
  const { marca } = datos;
  const e = escaparHtml;
  const cuerpo = [
    `<p style="margin:0 0 16px;font-size:18px;font-weight:700">${e(x.saludo(datos.nombre))}</p>`,
    `<p style="margin:0 0 16px">${e(x.intro(marca.nombreCadena))}</p>`,
    `<p style="margin:0">${e(x.paso)}</p>`,
    boton(marca, datos.url, x.boton),
    `<p style="margin:0;font-size:14px;color:${t.colorTextMuted}">${e(x.yaTenes)}</p>`,
  ].join("\n");
  return {
    asunto: x.asunto(marca.nombreCadena),
    html: armar(marca, cuerpo, x.pie),
    texto: [x.saludo(datos.nombre), "", x.intro(marca.nombreCadena), "", x.paso, "", `${x.boton}: ${datos.url}`, "", x.yaTenes, "", x.pie].join(
      "\n",
    ),
  };
}

/** Aviso a quien se suma al equipo desde el panel (C-36, design D7): rol, sede y cómo entrar. */
export function mailSumadoAlEquipo(datos: {
  marca: MarcaDeMail;
  nombre: string;
  rol: "entrenador" | "admin_sede" | "nutricionista";
  sede: string;
  url: string;
  cuentaNueva: boolean;
}): ContenidoMail {
  const x = textosMail.sumadoAlEquipo;
  const { marca } = datos;
  const e = escaparHtml;
  const intro = x.intro(marca.nombreCadena, x.roles[datos.rol], datos.sede);
  const paso = datos.cuentaNueva ? x.pasoNueva : x.pasoExistente;
  const textoBoton = datos.cuentaNueva ? x.botonNueva : x.botonExistente;
  const cuerpo = [
    `<p style="margin:0 0 16px;font-size:18px;font-weight:700">${e(x.saludo(datos.nombre))}</p>`,
    `<p style="margin:0 0 16px">${e(intro)}</p>`,
    `<p style="margin:0">${e(paso)}</p>`,
    boton(marca, datos.url, textoBoton),
  ].join("\n");
  return {
    asunto: x.asunto(marca.nombreCadena),
    html: armar(marca, cuerpo, x.pie),
    texto: [x.saludo(datos.nombre), "", intro, "", paso, "", `${textoBoton}: ${datos.url}`, "", x.pie].join("\n"),
  };
}

/** C-33: invitación a un profesional. Lleva el nombre del socio, qué verá y hasta cuándo; nada de lo registrado. */
export function mailInvitacionProfesional(datos: {
  marca: MarcaDeMail;
  nombreSocio: string;
  ve: string;
  puede: string;
  dias: number;
  url: string;
  venceEn: Date;
}): ContenidoMail {
  const x = textosMail.invitacionProfesional;
  const { marca } = datos;
  const e = escaparHtml;
  const intro = x.intro(marca.nombreCadena);
  const cuerpo = [
    `<p style="margin:0 0 16px;font-size:18px;font-weight:700">${e(x.titulo(datos.nombreSocio))}</p>`,
    `<p style="margin:0 0 16px">${e(intro)}</p>`,
    `<p style="margin:0 0 8px">${e(x.ve(datos.ve))}</p>`,
    `<p style="margin:0 0 8px">${e(x.puede(datos.puede))}</p>`,
    `<p style="margin:0 0 16px">${e(x.dias(datos.dias))}</p>`,
    `<p style="margin:0">${e(x.paso)}</p>`,
    boton(marca, datos.url, x.boton),
    `<p style="margin:0;font-size:14px;color:${t.colorTextMuted}">${e(x.vence(fecha(datos.venceEn)))}</p>`,
  ].join("\n");
  return {
    asunto: x.asunto(datos.nombreSocio, nombreApp(marca)),
    html: armar(marca, cuerpo, x.pie(datos.nombreSocio)),
    texto: [
      x.titulo(datos.nombreSocio),
      "",
      intro,
      "",
      x.ve(datos.ve),
      x.puede(datos.puede),
      x.dias(datos.dias),
      "",
      x.paso,
      "",
      `${x.boton}: ${datos.url}`,
      "",
      x.vence(fecha(datos.venceEn)),
      "",
      x.pie(datos.nombreSocio),
    ].join("\n"),
  };
}

/** C-52: pedido al tutor de un menor. Lleva solo el nombre del menor y la cadena. */
export function mailPedidoTutor(datos: { marca: MarcaDeMail; nombre: string; url: string }): ContenidoMail {
  const x = textosMail.pedidoTutor;
  const { marca } = datos;
  const e = escaparHtml;
  const intro = x.intro(datos.nombre, marca.nombreCadena);
  const cuerpo = [
    `<p style="margin:0 0 16px;font-size:18px;font-weight:700">${e(x.titulo(datos.nombre))}</p>`,
    `<p style="margin:0">${e(intro)}</p>`,
    boton(marca, datos.url, x.boton),
    `<p style="margin:0;font-size:14px;color:${t.colorTextMuted}">${e(x.vence)}</p>`,
  ].join("\n");
  return {
    asunto: x.asunto(datos.nombre, nombreApp(marca)),
    html: armar(marca, cuerpo, x.pie(datos.nombre)),
    texto: [x.titulo(datos.nombre), "", intro, "", `${x.boton}: ${datos.url}`, "", x.vence, "", x.pie(datos.nombre)].join("\n"),
  };
}

/** C-52: confirmación al tutor, con el enlace para revocar. */
export function mailTutorAutorizado(datos: { marca: MarcaDeMail; nombre: string; urlRevocar: string }): ContenidoMail {
  const x = textosMail.tutorAutorizado;
  const { marca } = datos;
  const e = escaparHtml;
  const intro = x.intro(datos.nombre, marca.nombreCadena);
  const cuerpo = [
    `<p style="margin:0 0 16px;font-size:18px;font-weight:700">${e(x.titulo)}</p>`,
    `<p style="margin:0 0 16px">${e(intro)}</p>`,
    `<p style="margin:0">${e(x.revocar)}</p>`,
    boton(marca, datos.urlRevocar, x.boton),
  ].join("\n");
  return {
    asunto: x.asunto(datos.nombre),
    html: armar(marca, cuerpo, x.pie),
    texto: [x.titulo, "", intro, "", x.revocar, "", `${x.boton}: ${datos.urlRevocar}`, "", x.pie].join("\n"),
  };
}
