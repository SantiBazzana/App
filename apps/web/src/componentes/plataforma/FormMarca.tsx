"use client";

import { aplicarMarca, tokensClaro, tokensOscuro } from "@app/ui-tokens";
import { useActionState, useEffect, useState } from "react";
import { guardarMarcaAccion, type EstadoAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import { conVariables } from "@/lib/plataforma/formato";
import { BotonEnviar, Resultado } from "./FormularioAccion";

const t = textos.plataforma.marca;
const HEX = /^#[0-9a-f]{6}$/;

export interface DatosMarca {
  gimnasioId: string;
  nombre: string;
  nombreApp: string;
  colorAcento: string;
  logoUrl: string | null;
  logoNombre: string | null;
  planId: string;
}

const iniciales = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "—";

/**
 * Datos y marca de la cadena (mockup 3). La vista previa usa los tokens de los dos temas con el acento
 * aplicado por `aplicarMarca`, igual que la app; el aviso de contraste sale del mismo cálculo (D6).
 */
export function FormMarca({ datos, planes }: { datos: DatosMarca; planes: { id: string; texto: string }[] }) {
  const [estado, enviar] = useActionState<EstadoAccion, FormData>(guardarMarcaAccion, { ok: null, mensaje: null });
  const [nombreApp, setNombreApp] = useState(datos.nombreApp);
  const [color, setColor] = useState(datos.colorAcento);
  const [logoLocal, setLogoLocal] = useState<{ url: string; nombre: string } | null>(null);
  const [quitar, setQuitar] = useState(false);
  // Cambiar la clave vacía el selector de archivo al quitar el logo.
  const [claveArchivo, setClaveArchivo] = useState(0);

  useEffect(() => () => (logoLocal ? URL.revokeObjectURL(logoLocal.url) : undefined), [logoLocal]);

  const acento = color.trim().toLowerCase();
  const colorValido = HEX.test(acento);
  const oscura = aplicarMarca(tokensOscuro, colorValido ? acento : tokensOscuro.brandAccent, "oscuro");
  const clara = aplicarMarca(tokensClaro, colorValido ? acento : tokensClaro.brandAccent, "claro");
  const marca = oscura.ok ? oscura.valor : null;
  const logoVisible = quitar ? null : (logoLocal?.url ?? datos.logoUrl);
  const nombreLogo = quitar ? null : (logoLocal?.nombre ?? datos.logoNombre);
  const app = nombreApp.trim() || datos.nombre;
  const estiloAcento = marca ? { background: marca.tokens.brandAccent, color: marca.tokens.brandOnAccent } : undefined;

  const previa = (tokens: typeof tokensOscuro, fondo: string) => (
    <div className="previa" style={{ background: fondo, color: tokens.colorText }}>
      <div className="previa-cab">
        <i style={{ background: tokens.brandAccent, color: tokens.brandOnAccent }}>{iniciales(app)}</i>
        {app}
      </div>
      <span className="sm">{t.previaTexto}</span>
      <span className="btn" style={{ background: tokens.brandAccent, color: tokens.brandOnAccent }}>
        {t.previaBoton}
      </span>
    </div>
  );

  return (
    <div className="dos-col">
      <div className="caja">
        <form className="form" action={enviar} noValidate>
          <input type="hidden" name="gimnasioId" value={datos.gimnasioId} />
          <input type="hidden" name="planActual" value={datos.planId} />
          <input type="hidden" name="quitarLogo" value={quitar ? "1" : "0"} />
          <div className="form form-2">
            <div className="campo-p">
              <label htmlFor="m-nombre">{t.nombre}</label>
              <input className="control" id="m-nombre" name="nombre" defaultValue={datos.nombre} maxLength={120} required />
            </div>
            <div className="campo-p">
              <label htmlFor="m-app">{t.nombreApp}</label>
              <input className="control" id="m-app" name="nombreApp" value={nombreApp} onChange={(e) => setNombreApp(e.target.value)} maxLength={30} />
              <span className="ayuda">{t.nombreAppAyuda}</span>
            </div>
          </div>
          <div className="campo-p">
            <label htmlFor="m-color">{t.color}</label>
            <div className="fila-color">
              <span className="muestra" style={colorValido ? { background: acento } : undefined} aria-hidden="true" />
              <input
                className="control mono control-corto"
                id="m-color"
                name="colorAcento"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                aria-invalid={!colorValido}
                maxLength={7}
              />
            </div>
            {!colorValido ? <span className="error-campo">{t.colorInvalido}</span> : null}
          </div>
          <div className="campo-p">
            <span className="etiqueta" id="m-logo-etiqueta">
              {t.logo}
            </span>
            <div className="zona-logo">
              {logoVisible ? (
                // eslint-disable-next-line @next/next/no-img-element -- logo de Storage o vista local del archivo elegido
                <img className="logo-cadena" src={logoVisible} alt="" />
              ) : (
                <span className="logo-cadena" style={estiloAcento} aria-hidden="true">
                  {iniciales(app)}
                </span>
              )}
              <div>
                <b className="sm">{nombreLogo ?? t.sinLogo}</b>
                <p className="xs muted">{t.logoAyuda}</p>
                <div className="grupo-botones arriba">
                  <label className="btn btn-secundario btn-chico">
                    {t.cambiarLogo}
                    <input
                      key={claveArchivo}
                      className="archivo-oculto"
                      type="file"
                      name="logo"
                      accept="image/png,image/jpeg,image/webp"
                      aria-labelledby="m-logo-etiqueta"
                      onChange={(e) => {
                        const archivo = e.target.files?.[0];
                        if (!archivo) return;
                        setQuitar(false);
                        setLogoLocal({ url: URL.createObjectURL(archivo), nombre: archivo.name });
                      }}
                    />
                  </label>
                  {logoVisible ? (
                    <button
                      type="button"
                      className="btn btn-secundario btn-chico"
                      onClick={() => {
                        setLogoLocal(null);
                        setQuitar(true);
                        setClaveArchivo((n) => n + 1);
                        setClaveArchivo((n) => n + 1);
                      }}
                    >
                      {t.quitarLogo}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
          <div className="campo-p">
            <label htmlFor="m-plan">{t.plan}</label>
            <select className="control" id="m-plan" name="planId" defaultValue={datos.planId}>
              {planes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.texto}
                </option>
              ))}
            </select>
          </div>
          <Resultado estado={estado} />
          <div className="grupo-botones">
            <BotonEnviar enviando={textos.plataforma.guardando} disabled={!colorValido}>
              {t.guardar}
            </BotonEnviar>
          </div>
        </form>
      </div>
      <div className="caja">
        <div className="caja-cab">
          <h2>{t.vistaPrevia}</h2>
          <span className="xs muted">{t.asiSeVe}</span>
        </div>
        <div className="previas">
          {oscura.ok ? previa(oscura.valor.tokens, oscura.valor.tokens.colorBg) : null}
          {clara.ok ? previa(clara.valor.tokens, clara.valor.tokens.colorSurface) : null}
        </div>
        {marca && colorValido ? (
          marca.contrasteSuficiente ? (
            <div className="nota nota-ok arriba" role="status">
              <span aria-hidden="true">✓</span>
              <div>
                <b>{t.contrasteOk}</b>
                <span className="muted">{conVariables(t.contrasteOkTexto, { ratio: marca.contrasteSobreAcento.toLocaleString("es-AR") })}</span>
              </div>
            </div>
          ) : (
            <div className="nota nota-aviso arriba" role="status">
              <span aria-hidden="true">!</span>
              <div>
                <b>{t.contrasteBajo}</b>
                <span className="muted">{conVariables(t.contrasteBajoTexto, { ratio: marca.contrasteSobreAcento.toLocaleString("es-AR") })}</span>
              </div>
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
