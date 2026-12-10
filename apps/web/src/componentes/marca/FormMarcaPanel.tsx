"use client";

import { useActionState, useEffect, useState } from "react";
import { guardarMarcaPanelAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { Icono } from "@/componentes/panel/Icono";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { logoValido } from "@/lib/marca/validacion";
import { VistaPreviaMarca } from "./VistaPreviaMarca";

const t = textos.panel.marca;
const HEX = /^#[0-9a-f]{6}$/;

export interface DatosMarcaPanel {
  slug: string;
  nombre: string;
  nombreApp: string | null;
  /** Color guardado, o el acento de la plataforma si la cadena no tiene. */
  color: string;
  logoUrl: string | null;
  logoNombre: string | null;
  inicial: string;
}

/**
 * Campos de la marca (mockups 1–4). Se vuelven a montar cuando cambia lo guardado (ver `FormMarcaPanel`),
 * así después de guardar arrancan de los valores nuevos.
 */
function Campos({ d, pendiente }: { d: DatosMarcaPanel; pendiente: boolean }) {
  const [color, setColor] = useState(d.color);
  const [logoLocal, setLogoLocal] = useState<{ url: string; nombre: string } | null>(null);
  const [quitar, setQuitar] = useState(false);
  const [logoMalo, setLogoMalo] = useState<string | null>(null);
  // Cambiar la clave vacía el selector de archivo (al quitar, al descartar o con un archivo inválido).
  const [claveArchivo, setClaveArchivo] = useState(0);

  useEffect(() => () => (logoLocal ? URL.revokeObjectURL(logoLocal.url) : undefined), [logoLocal]);

  const acento = color.trim().toLowerCase();
  const colorValido = HEX.test(acento);
  const logoVisible = quitar ? null : (logoLocal?.url ?? d.logoUrl);
  const nombreLogo = quitar ? null : logoLocal ? t.sinGuardar(logoLocal.nombre) : d.logoNombre;
  const estiloInicial = colorValido ? { background: acento } : undefined;

  const descartar = () => {
    setColor(d.color);
    setLogoLocal(null);
    setQuitar(false);
    setLogoMalo(null);
    setClaveArchivo((n) => n + 1);
  };

  return (
    <div className="dos-col marca-cols">
      <div className="caja marca-form">
        <div>
          <h2>{t.tuMarca}</h2>
          <p className="sm muted">{t.tuMarcaAyuda}</p>
        </div>
        <input type="hidden" name="quitarLogo" value={quitar ? "1" : "0"} />

        <div className="campo-p">
          <label htmlFor="m-color">{t.color}</label>
          <div className="fila-color">
            <input
              type="color"
              className="selector-color"
              aria-label={t.elegirColor}
              value={colorValido ? acento : d.color}
              onChange={(e) => setColor(e.target.value)}
            />
            <input
              className="control mono control-corto"
              id="m-color"
              name="colorAcento"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-invalid={!colorValido}
              aria-describedby="m-color-ayuda"
              maxLength={7}
              spellCheck={false}
            />
          </div>
          <span className="ayuda" id="m-color-ayuda">
            {t.colorAyuda}
          </span>
          {!colorValido ? (
            <span className="error-campo" role="alert">
              <Icono nombre="alerta" />
              {t.colorInvalido}
            </span>
          ) : null}
        </div>

        <div className="campo-p">
          <span className="etiqueta" id="m-logo-etiqueta">
            {t.logo}
          </span>
          <div className={logoMalo ? "zona-logo con-error" : "zona-logo"}>
            {logoVisible ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo de Storage o vista local del archivo elegido
              <img className="logo-grande con-logo" src={logoVisible} alt="" />
            ) : (
              <span className="logo-grande" style={estiloInicial} aria-hidden="true">
                {d.inicial}
              </span>
            )}
            <div>
              <b className="sm">{nombreLogo ?? t.sinLogo}</b>
              <p className="xs muted">{t.logoAyuda}</p>
              <div className="grupo-botones arriba-chico">
                <label className="btn btn-secundario btn-chico">
                  <Icono nombre="subir" />
                  {logoVisible ? t.cambiarLogo : t.subirLogo}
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
                      if (!logoValido(archivo)) {
                        setLogoMalo(archivo.name);
                        setClaveArchivo((n) => n + 1);
                        return;
                      }
                      setLogoMalo(null);
                      setQuitar(false);
                      setLogoLocal({ url: URL.createObjectURL(archivo), nombre: archivo.name });
                    }}
                  />
                </label>
                {logoVisible ? (
                  <button
                    type="button"
                    className="btn btn-fantasma btn-chico"
                    onClick={() => {
                      setLogoLocal(null);
                      setQuitar(true);
                      setClaveArchivo((n) => n + 1);
                    }}
                  >
                    <Icono nombre="papelera" />
                    {t.quitarLogo}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
          {logoMalo ? (
            <span className="error-campo" role="alert">
              <Icono nombre="alerta" />
              {t.logoInvalido(logoMalo)}
            </span>
          ) : null}
        </div>

        <div className="campo-p">
          <span className="etiqueta">{t.nombres}</span>
          <div className="solo-lectura">
            <span>{t.cadena}</span>
            <b>{d.nombre}</b>
          </div>
          <div className="solo-lectura">
            <span>{t.app}</span>
            <b>{d.nombreApp ?? d.nombre}</b>
          </div>
          <div className="nota nota-info">
            <Icono nombre="candado" />
            <span>{t.nombresAviso}</span>
          </div>
        </div>

        <div className="pie-form">
          <button className="btn btn-primario" type="submit" disabled={!colorValido || pendiente}>
            {pendiente ? t.guardando : t.guardar}
          </button>
          <button className="btn btn-fantasma" type="button" onClick={descartar} disabled={pendiente}>
            {t.descartar}
          </button>
        </div>
      </div>

      <VistaPreviaMarca
        color={colorValido ? acento : d.color}
        logoUrl={logoVisible}
        inicial={d.inicial}
        nombreCadena={d.nombre}
        nombreApp={d.nombreApp ?? d.nombre}
      />
    </div>
  );
}

/** Sección Marca del panel (C-37): el Jefe cambia el color de acento y el logo de su cadena. */
export function FormMarcaPanel({ datos }: { datos: DatosMarcaPanel }) {
  const [estado, enviar, pendiente] = useActionState<EstadoAccion, FormData>(guardarMarcaPanelAccion, { ok: null, mensaje: null });
  return (
    <form action={enviar} noValidate>
      <input type="hidden" name="cadena" value={datos.slug} />
      {estado.ok === true ? (
        <div className="nota nota-ok abajo" role="status">
          <Icono nombre="listo" />
          <div>
            <b>{t.guardada}</b>
            <span>{t.guardadaTexto}</span>
          </div>
        </div>
      ) : null}
      {estado.ok === false && estado.mensaje ? (
        <div className="nota nota-error abajo" role="alert">
          <Icono nombre="alerta" />
          <span>{estado.mensaje}</span>
        </div>
      ) : null}
      <Campos key={`${datos.color}|${datos.logoUrl ?? ""}`} d={datos} pendiente={pendiente} />
    </form>
  );
}
