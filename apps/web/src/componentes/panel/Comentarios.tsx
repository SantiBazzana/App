"use client";

import { MAX_COMENTARIO } from "@app/shared";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  borrarComentarioAccion,
  comentarAccion,
  editarComentarioAccion,
  type EstadoComentario,
} from "@/app/(panel)/panel/[cadena]/socios/acciones-comentarios";
import { BotonEnviar } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { Icono } from "./Icono";

/**
 * Comentarios del detalle de un entrenamiento (C-40, mockups 4, 4b, 5 y 6): lista, escribir, editar y
 * borrar los propios. Las fechas y nombres llegan ya formateados desde el servidor.
 */

const t = textos.panel.seguimiento.comentarios;
const INICIAL: EstadoComentario = { ok: null, mensaje: null, codigo: null };
const NUMERO = new Intl.NumberFormat("es-AR");

export interface ComentarioParaMostrar {
  id: string;
  texto: string;
  autor: string;
  iniciales: string;
  fecha: string;
  editado: boolean;
  esPropio: boolean;
}

const largo = (s: string) => s.trim().length;

function Contador({ texto }: { texto: string }) {
  const n = largo(texto);
  return <span className={n > MAX_COMENTARIO ? "seg-contador error num" : "seg-contador num"}>{t.contador(NUMERO.format(n))}</span>;
}

function ErrorDeLargo({ id }: { id: string }) {
  return (
    <span className="seg-error" id={id}>
      <Icono nombre="alerta" />
      {t.demasiadoLargo}
    </span>
  );
}

/** Aviso de error de una acción: SIN_PERMISO tiene su propio texto (mockup 6). */
function AvisoDeError({ estado, nombre }: { estado: EstadoComentario; nombre: string }) {
  if (estado.ok !== false) return null;
  return (
    <div className="nota nota-error" role="alert">
      <Icono nombre="alerta" />
      {estado.codigo === "SIN_PERMISO" ? (
        <div>
          <b>{t.sinPermisoTitulo(nombre)}</b>
          {t.sinPermisoTexto}
        </div>
      ) : (
        <div>{estado.mensaje}</div>
      )}
    </div>
  );
}

function Editar({ c, nombre, cadena, alTerminar }: { c: ComentarioParaMostrar; nombre: string; cadena: string; alTerminar: () => void }) {
  const [estado, enviar] = useActionState(editarComentarioAccion, INICIAL);
  const [texto, setTexto] = useState(c.texto);
  const errorId = useId();
  const largoDeMas = largo(texto) > MAX_COMENTARIO;
  useEffect(() => {
    if (estado.ok) alTerminar();
  }, [estado, alTerminar]);
  return (
    <form action={enviar} className="seg-escribir">
      <input type="hidden" name="cadena" value={cadena} />
      <input type="hidden" name="comentarioId" value={c.id} />
      <textarea
        className="control seg-area"
        name="texto"
        aria-label={t.editarEtiqueta}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        aria-invalid={largoDeMas || undefined}
        aria-describedby={largoDeMas ? errorId : undefined}
        autoFocus
      />
      {largoDeMas ? <ErrorDeLargo id={errorId} /> : null}
      <AvisoDeError estado={estado} nombre={nombre} />
      <div className="seg-pie">
        <Contador texto={texto} />
        <span className="grupo-botones">
          <button type="button" className="btn btn-fantasma btn-chico" onClick={alTerminar}>
            {t.cancelar}
          </button>
          <BotonEnviar className="btn btn-primario btn-chico" enviando={t.guardando} disabled={largoDeMas || largo(texto) === 0}>
            {t.guardar}
          </BotonEnviar>
        </span>
      </div>
    </form>
  );
}

function Borrar({ c, nombre, cadena }: { c: ComentarioParaMostrar; nombre: string; cadena: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const [estado, enviar] = useActionState(borrarComentarioAccion, INICIAL);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>
        {t.borrar}
      </button>
      <dialog ref={ref} className="dialogo" aria-labelledby={tituloId}>
        <form action={enviar} className="cuerpo">
          <input type="hidden" name="cadena" value={cadena} />
          <input type="hidden" name="comentarioId" value={c.id} />
          <div className="dialogo-cab">
            <h2 id={tituloId}>{t.borrarTitulo}</h2>
          </div>
          <p className="sm">{t.borrarTexto(nombre)}</p>
          <AvisoDeError estado={estado} nombre={nombre} />
          <div className="dialogo-pie">
            <button type="button" className="btn btn-secundario" onClick={() => ref.current?.close()} autoFocus>
              {t.cancelar}
            </button>
            <BotonEnviar className="btn btn-peligro" enviando={t.borrando}>
              {t.borrar}
            </BotonEnviar>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Comentario({ c, nombre, cadena, puedeActuar }: { c: ComentarioParaMostrar; nombre: string; cadena: string; puedeActuar: boolean }) {
  const [editando, setEditando] = useState(false);
  return (
    <div className={c.esPropio ? "seg-com propio" : "seg-com"}>
      <span className="avatar" aria-hidden="true">
        {c.iniciales}
      </span>
      <div className="seg-com-cuerpo">
        <div className="seg-meta">
          <b>{c.esPropio ? t.vos : c.autor}</b>
          <span>{c.fecha}</span>
          {c.editado ? <span>{t.editado}</span> : null}
        </div>
        {editando ? (
          <Editar c={c} nombre={nombre} cadena={cadena} alTerminar={() => setEditando(false)} />
        ) : (
          <>
            <p>{c.texto}</p>
            {c.esPropio && puedeActuar ? (
              <div className="seg-acciones">
                <button type="button" onClick={() => setEditando(true)}>
                  {t.editar}
                </button>
                <Borrar c={c} nombre={nombre} cadena={cadena} />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

function Nuevo({ entrenamientoId, nombre, cadena }: { entrenamientoId: string; nombre: string; cadena: string }) {
  const [estado, enviar] = useActionState(comentarAccion, INICIAL);
  const [texto, setTexto] = useState("");
  const id = useId();
  const errorId = useId();
  const largoDeMas = largo(texto) > MAX_COMENTARIO;
  const sinPermiso = estado.codigo === "SIN_PERMISO";
  // Enviado bien: se limpia el campo (ajuste de estado durante el render, sin efecto).
  const [visto, setVisto] = useState(estado);
  if (visto !== estado) {
    setVisto(estado);
    if (estado.ok) setTexto("");
  }
  return (
    <form action={enviar} className="seg-escribir">
      <input type="hidden" name="cadena" value={cadena} />
      <input type="hidden" name="entrenamientoId" value={entrenamientoId} />
      <label className="sm seg-etiqueta" htmlFor={id}>
        {t.nuevo}
      </label>
      <textarea
        className="control seg-area"
        id={id}
        name="texto"
        placeholder={t.placeholder(nombre)}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        aria-invalid={largoDeMas || undefined}
        aria-describedby={largoDeMas ? errorId : undefined}
      />
      {largoDeMas ? <ErrorDeLargo id={errorId} /> : null}
      <AvisoDeError estado={estado} nombre={nombre} />
      <div className="seg-pie">
        <Contador texto={texto} />
        <BotonEnviar className="btn btn-primario btn-chico" enviando={t.enviando} disabled={sinPermiso || largoDeMas || largo(texto) === 0}>
          {t.comentar}
        </BotonEnviar>
      </div>
    </form>
  );
}

export function Comentarios(props: {
  cadena: string;
  entrenamientoId: string;
  nombreSocio: string;
  comentarios: ComentarioParaMostrar[];
  /** Falso para el socio mismo o si quien mira no puede comentar. */
  puedeComentar: boolean;
}) {
  return (
    <aside className="seg-comentarios" aria-label={t.titulo}>
      <div className="caja">
        <div className="seccion-cab">
          <h2>{t.titulo}</h2>
          <span className="xs muted">{t.bajada(props.nombreSocio)}</span>
        </div>
        {props.comentarios.length === 0 ? <p className="sm muted">{t.vacio}</p> : null}
        {props.comentarios.map((c) => (
          <Comentario key={c.id} c={c} nombre={props.nombreSocio} cadena={props.cadena} puedeActuar={props.puedeComentar} />
        ))}
        {props.puedeComentar ? (
          <>
            <hr className="seg-separador" />
            <Nuevo entrenamientoId={props.entrenamientoId} nombre={props.nombreSocio} cadena={props.cadena} />
          </>
        ) : null}
      </div>
    </aside>
  );
}
