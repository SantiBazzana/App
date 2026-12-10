"use client";

import { aplicarMarca, contraste, tokensClaro, tokensOscuro, type Tema, type Tokens } from "@app/ui-tokens";
import { useState, type CSSProperties } from "react";
import { Icono } from "@/componentes/panel/Icono";
import { textos } from "@/i18n/es-AR";

const t = textos.panel.marca;
const ratio = (n: number) => `${n.toLocaleString("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}:1`;

/** Logo de la cadena o su inicial sobre el acento (en la vista previa, con los tokens del tema elegido). */
function MiniLogo({ logoUrl, inicial }: { logoUrl: string | null; inicial: string }) {
  return (
    <span className="mini-logo" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo de Storage o vista local del archivo elegido */}
      {logoUrl ? <img src={logoUrl} alt="" /> : inicial}
    </span>
  );
}

/**
 * Vista previa de la marca (C-37, mockups 1–5): el panel y la app con el acento del formulario, en el
 * tema elegido, y los dos contrastes que calcula `aplicarMarca` (el mismo cálculo que usa la app).
 */
export function VistaPreviaMarca(props: { color: string; logoUrl: string | null; inicial: string; nombreCadena: string; nombreApp: string }) {
  const [tema, setTema] = useState<Tema>("oscuro");
  const base: Tokens = tema === "oscuro" ? tokensOscuro : tokensClaro;
  const resultado = aplicarMarca(base, props.color, tema);
  if (!resultado.ok) return null;
  const m = resultado.valor;
  const k = m.tokens;
  const ajustado = k.brandAccentText !== k.brandAccent;
  const fondo = tema === "oscuro" ? t.fondoOscuro : t.fondoClaro;
  const estilo = {
    "--p-bg": k.colorBg,
    "--p-surface": k.colorSurface,
    "--p-surface2": k.colorSurface2,
    "--p-text": k.colorText,
    "--p-muted": k.colorTextMuted,
    "--p-border": k.colorBorder,
    "--p-accent": k.brandAccent,
    "--p-on": k.brandOnAccent,
    "--p-acctext": k.brandAccentText,
    "--p-soft": k.brandAccentSoft,
  } as CSSProperties;
  // Texto claro sobre el acento si contrasta más con el texto del tema claro (oscuro) que con el del oscuro.
  const blanco = contraste(k.brandOnAccent, tokensClaro.colorText) > contraste(k.brandOnAccent, tokensOscuro.colorText);

  return (
    <section className="caja marca-previa" aria-labelledby="t-previa">
      <div className="previa-cab">
        <div>
          <h2 id="t-previa">{t.vistaPrevia}</h2>
          <p className="sm muted">{t.vistaPreviaAyuda}</p>
        </div>
        <div className="segmento" role="group" aria-label={t.temaPrevia}>
          {(["oscuro", "claro"] as const).map((x) => (
            <button key={x} type="button" aria-pressed={tema === x} onClick={() => setTema(x)}>
              {x === "oscuro" ? t.oscuro : t.claro}
            </button>
          ))}
        </div>
      </div>

      <div className="escenario" style={estilo}>
        <div>
          <div className="rotulo">{t.panel}</div>
          <div className="mini-panel">
            <div className="mini-top">
              <MiniLogo logoUrl={props.logoUrl} inicial={props.inicial} />
              {props.nombreCadena}
            </div>
            <div className="mini-cuerpo">
              <div className="mini-nav">
                <span>{t.previaPanel.inicio}</span>
                <span className="act">{t.previaPanel.socios}</span>
                <span>{t.previaPanel.equipo}</span>
                <span>{t.previaPanel.sedes}</span>
              </div>
              <div className="mini-main">
                <b>{t.previaPanel.socios}</b>
                <span className="mini-chip">{t.previaPanel.rol}</span>
                <span className="mini-link">{t.previaPanel.enlace}</span>
                <span className="mini-boton">{t.previaPanel.boton}</span>
              </div>
            </div>
          </div>
        </div>
        <div>
          <div className="rotulo">{t.appDelSocio}</div>
          <div className="telefono">
            <div className="tel-barra">
              <MiniLogo logoUrl={props.logoUrl} inicial={props.inicial} />
              {props.nombreApp}
            </div>
            <div className="tel-cuerpo">
              <div className="tel-tarjeta">
                <small>{t.previaApp.hoy}</small>
                <b>{t.previaApp.rutina}</b>
                <span className="tel-boton">{t.previaApp.empezar}</span>
              </div>
              <div className="tel-tarjeta">
                <small>{t.previaApp.record}</small>
                <div className="tel-record">
                  <span>{t.previaApp.ejercicio}</span>
                  <b className="num">{t.previaApp.peso}</b>
                </div>
              </div>
            </div>
            <div className="tel-tabs">
              {t.previaApp.pestanas.map((p, i) => (
                <span key={p} className={i === 0 ? "act" : undefined}>
                  <i />
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="contrastes">
        <div className="contraste">
          <span className="sm">{t.textoSobreAcento}</span>
          <span className="valor num">{ratio(m.contrasteSobreAcento)}</span>
          <span className="muestra">
            <i style={{ background: k.brandAccent, color: k.brandOnAccent }}>Aa</i>
            {blanco ? t.textoBlanco(k.brandAccent) : t.textoOscuro(k.brandAccent)}
          </span>
          <span className={m.contrasteSuficiente ? "insignia i-ok" : "insignia i-error"}>{m.contrasteSuficiente ? t.seLee : t.noSeLee}</span>
        </div>
        <div className="contraste">
          <span className="sm">{t.acentoComoTexto}</span>
          <span className="valor num">{ratio(m.contrasteTextoSobreSuperficie)}</span>
          <span className="muestra">
            <i style={{ background: k.colorSurface, color: k.brandAccentText }}>Aa</i>
            {ajustado ? t.ajustadoSobreFondo(k.brandAccentText, fondo) : t.sobreFondo(k.brandAccentText, fondo)}
          </span>
          <span className={ajustado ? "insignia i-aviso" : "insignia i-ok"}>{ajustado ? t.ajustado : t.seLee}</span>
        </div>
      </div>
      {ajustado ? (
        <div className="nota nota-aviso arriba" role="status">
          <Icono nombre="alerta" />
          <div>
            <b>{tema === "oscuro" ? t.ajusteTitulo : t.ajusteTituloOscura}</b>
            <span>{t.ajusteTexto(ratio(contraste(k.brandAccent, k.colorSurface)), k.brandAccentText, fondo)}</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
