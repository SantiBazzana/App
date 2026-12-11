"use client";

import { MAX_NOMBRE_RUTINA } from "@app/shared";
import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { asignarRutinaAccion, type EstadoAsignar } from "@/app/(panel)/panel/[cadena]/acciones";
import { textos } from "@/i18n/es-AR";
import { coincide, iniciales } from "@/lib/panel/rutinas-acciones";
import { Icono } from "./Icono";

/**
 * Asignar a uno o varios socios (C-39, mockup 6): todo o nada. Si la base rechaza a un socio, el
 * mensaje lo nombra y su fila queda marcada para sacarlo de la lista (D1).
 */

const t = textos.panel.rutinas.asignar;
const MAX = 50;
const INICIAL: EstadoAsignar = { ok: null, mensaje: null, socioConError: null, yaAsignada: false };

export interface SocioDeLaLista {
  id: string;
  nombre: string;
  visible: string;
  sedes: string;
}

/** El nombre que va a poner la base (`<plantilla> · <socio>`, recortado a 80), para la vista previa. */
function nombreDeLaCopia(plantilla: string, socio: string): string {
  const sufijo = ` · ${socio}`;
  return `${plantilla.slice(0, Math.max(0, MAX_NOMBRE_RUTINA - sufijo.length)).trim()}${sufijo}`;
}

export function AsignarRutina(props: { slug: string; rutina: { id: string; nombre: string; esPlantilla: boolean }; socios: SocioDeLaLista[]; volver: string }) {
  const [estado, enviar, pendiente] = useActionState(asignarRutinaAccion, INICIAL);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const visibles = props.socios.filter((s) => coincide(s.nombre, q));
  const elegidas = props.socios.filter((s) => elegidos.includes(s.id));
  const alternar = (id: string) => setElegidos((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  // Sin `action`: React resetearía el formulario al terminar y desmarcaría las casillas (controladas).
  const alEnviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    startTransition(() => enviar(datos));
  };

  return (
    <form onSubmit={alEnviar} noValidate>
      <input type="hidden" name="cadena" value={props.slug} />
      <input type="hidden" name="rutinaId" value={props.rutina.id} />
      {elegidos.map((id) => (
        <input key={id} type="hidden" name="socio" value={id} />
      ))}
      {estado.ok === false && estado.mensaje ? (
        <div className="nota nota-error nota-bloque" role="alert">
          <Icono nombre="alerta" />
          <div>
            <b>{t.errorTitulo}</b>
            {estado.mensaje}
          </div>
        </div>
      ) : null}
      <div className="dos-col">
        <div className="caja pila-p">
          <div className="caja-cab">
            <h2>{t.socios}</h2>
            <span className="contador num" role="status">
              {t.elegidos(elegidos.length)}
            </span>
          </div>
          {props.socios.length === 0 ? (
            <p className="muted">{t.sinSocios}</p>
          ) : (
            <>
              <label className="busca-simple">
                <span className="solo-lector">{t.buscar}</span>
                <input
                  className="control"
                  type="search"
                  value={q}
                  placeholder={t.buscar}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.preventDefault();
                  }}
                />
              </label>
              <div className="lista-opciones">
                {visibles.map((s) => {
                  const conError = estado.socioConError === s.id;
                  const elegido = elegidos.includes(s.id);
                  return (
                    <label key={s.id} className="opcion" data-error={conError || undefined}>
                      <input type="checkbox" checked={elegido} disabled={!elegido && elegidos.length >= MAX} onChange={() => alternar(s.id)} />
                      <span className="avatar" aria-hidden="true">
                        {iniciales(s.visible || s.nombre)}
                      </span>
                      <span className="txt">
                        <b>{s.nombre}</b>
                        <span className="xs muted">{conError ? `${s.sedes} · ${estado.yaAsignada ? t.yaLaTiene : t.noAsignable}` : s.sedes}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </>
          )}
          <p className="xs muted">{t.ayuda}</p>
        </div>
        <div className="caja pila-p">
          <h2>{props.rutina.esPlantilla ? t.seVanACrear : t.seVaAAsignar}</h2>
          {elegidas.length === 0 ? (
            <p className="sm muted">{t.ningunoElegido}</p>
          ) : (
            <div className="vista-previa-nombres">
              {elegidas.map((s) => (
                <code key={s.id}>{props.rutina.esPlantilla ? nombreDeLaCopia(props.rutina.nombre, s.visible || s.nombre) : s.nombre}</code>
              ))}
            </div>
          )}
          <p className="sm muted">{props.rutina.esPlantilla ? t.dondeEstan : textos.panel.rutinas.asignar.bajadaRutina}</p>
          <div className="pie-form">
            <Link className="btn btn-fantasma" href={props.volver}>
              {t.cancelar}
            </Link>
            <button type="submit" className="btn btn-primario" disabled={elegidos.length === 0 || pendiente} aria-busy={pendiente}>
              {pendiente ? textos.panel.comun.guardando : t.confirmar(elegidos.length)}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
