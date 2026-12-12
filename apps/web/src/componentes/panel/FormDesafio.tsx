"use client";

import { MAX_DESCRIPCION_DESAFIO, MAX_TITULO_DESAFIO, objetivoMaximo, TIPOS_DESAFIO, type DesafioDelPanel, type ErrorDesafio, type TipoDesafio } from "@app/shared";
import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { guardarDesafioAccion, type EstadoDesafioForm } from "@/app/(panel)/panel/[cadena]/acciones";
import { Resultado } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import { diaMes, fechaDeCierre, numero, rangoDeFechas, unidadDe } from "@/lib/panel/desafios-formato";
import type { EjercicioParaDesafio } from "@/lib/panel/desafios";
import { Campo } from "./Base";
import { Icono } from "./Icono";

/**
 * Alta y edición de un desafío (C-41, mockups 3, 3b y 4). Las reglas de un desafío empezado o con
 * participantes se muestran fijas y no se envían.
 */

const t = textos.panel.desafios;
const tf = t.form;
const INICIAL: EstadoDesafioForm = { ok: null, mensaje: null, errores: {} };

function textoDeError(e: ErrorDesafio | undefined): string | undefined {
  if (!e) return undefined;
  switch (e.codigo) {
    case "duracion_corta":
    case "duracion_larga":
      return tf.errores[e.codigo](e.n ?? 0);
    case "objetivo_maximo":
      return tf.errores.objetivo_maximo(numero(e.n ?? 0));
    default:
      return tf.errores[e.codigo];
  }
}

export function FormDesafio(props: {
  slug: string;
  hoy: string;
  desafio: DesafioDelPanel | null;
  ejercicios: EjercicioParaDesafio[];
  /** Adónde vuelve "Cancelar". */
  volver: string;
}) {
  const d = props.desafio;
  const fijo = d?.bloqueado ?? false;
  const [estado, enviar, pendiente] = useActionState(guardarDesafioAccion, INICIAL);
  const [tipo, setTipo] = useState<TipoDesafio>(d?.tipo ?? "cantidad_entrenamientos");
  const [inicio, setInicio] = useState(d?.inicio ?? props.hoy);
  const [fin, setFin] = useState(d?.fin ?? "");
  const errores = estado.errores;
  const cuantos = Object.keys(errores).length;

  // `onSubmit` en vez de `action`: React limpiaría el formulario aunque vuelva con errores.
  const alEnviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    startTransition(() => enviar(datos));
  };

  const maximo = inicio && fin && fin >= inicio ? objetivoMaximo(tipo, inicio, fin) : null;
  const ayudaObjetivo =
    maximo === null ? undefined : tipo === "racha" ? tf.objetivoAyudaSemanas(maximo) : tf.objetivoAyudaDias(maximo);

  return (
    <form className="desafio-form" onSubmit={alEnviar} noValidate>
      <input type="hidden" name="cadena" value={props.slug} />
      {d ? <input type="hidden" name="desafioId" value={d.id} /> : null}
      {cuantos > 0 ? (
        <div className="nota nota-error" role="alert">
          <Icono nombre="alerta" />
          <div>
            <b>{tf.revisar(cuantos)}</b> {tf.noGuardado}
          </div>
        </div>
      ) : null}

      <Campo id="titulo" etiqueta={tf.titulo} error={textoDeError(errores.titulo)}>
        {(aria) => <input {...aria} name="titulo" className="control" maxLength={MAX_TITULO_DESAFIO} defaultValue={d?.titulo ?? ""} />}
      </Campo>
      <Campo id="descripcion" etiqueta={`${tf.descripcion} ${tf.opcional}`} ayuda={tf.descripcionAyuda} error={textoDeError(errores.descripcion)}>
        {(aria) => <textarea {...aria} name="descripcion" className="control" rows={3} maxLength={MAX_DESCRIPCION_DESAFIO} defaultValue={d?.descripcion ?? ""} />}
      </Campo>

      {d && fijo ? (
        <div className="caja">
          <div className="nota nota-info">
            <Icono nombre="candado" />
            <div>
              <b>{tf.fijoTitulo}</b> {d.estado === "proximo" ? tf.fijoConParticipantes(d.participantes) : tf.fijoEmpezado(d.participantes)}
            </div>
          </div>
          <dl className="datos-fijos">
            <div>
              <dt>{tf.queSeCuenta}</dt>
              <dd>
                {tf.tipos[d.tipo].nombre}
                {d.ejercicioNombre ? ` · ${d.ejercicioNombre}` : ""}
              </dd>
            </div>
            <div>
              <dt>{t.detalle.objetivo}</dt>
              <dd>{unidadDe(d.tipo, d.objetivo)}</dd>
            </div>
            <div>
              <dt>{tf.fechas}</dt>
              <dd>{rangoDeFechas(d.inicio, d.fin, true)}</dd>
            </div>
            <div>
              <dt>{tf.rankingCorto}</dt>
              <dd>{d.rankingVisible ? t.conAlias : t.sinRanking}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <>
          <fieldset>
            <legend>{tf.queSeCuenta}</legend>
            <div className="tipos-desafio">
              {TIPOS_DESAFIO.map((x) => (
                <label key={x} className="tipo-desafio">
                  <input type="radio" name="tipo" value={x} checked={tipo === x} onChange={() => setTipo(x)} />
                  <span>
                    <b>{tf.tipos[x].nombre}</b>
                    <small>{tf.tipos[x].ayuda}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="dos-campos">
            {tipo === "volumen_ejercicio" ? (
              <Campo id="ejercicioId" etiqueta={tf.ejercicio} ayuda={tf.ejercicioAyuda} error={textoDeError(errores.ejercicioId)}>
                {(aria) => (
                  <select {...aria} name="ejercicioId" className="control" defaultValue={d?.ejercicioId ?? ""}>
                    <option value="">{tf.elegirEjercicio}</option>
                    {props.ejercicios.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
            ) : null}
            <Campo id="objetivo" etiqueta={tf.objetivo[tipo]} ayuda={ayudaObjetivo} error={textoDeError(errores.objetivo)}>
              {(aria) => (
                <input {...aria} name="objetivo" className="control num" inputMode="decimal" defaultValue={d ? String(d.objetivo).replace(".", ",") : ""} />
              )}
            </Campo>
          </div>
          <div className="dos-campos">
            <Campo id="inicio" etiqueta={tf.empieza} error={textoDeError(errores.inicio)}>
              {(aria) => <input {...aria} type="date" name="inicio" className="control" min={props.hoy} value={inicio} onChange={(e) => setInicio(e.target.value)} />}
            </Campo>
            <Campo id="fin" etiqueta={tf.termina} ayuda={fin ? tf.terminaAyudaCierre(diaMes(fechaDeCierre(fin))) : tf.terminaAyuda} error={textoDeError(errores.fin)}>
              {(aria) => <input {...aria} type="date" name="fin" className="control" min={inicio} value={fin} onChange={(e) => setFin(e.target.value)} />}
            </Campo>
          </div>
          <label className="casilla-desafio">
            <input type="checkbox" name="rankingVisible" defaultChecked={d?.rankingVisible ?? true} />
            <span>
              <b>{tf.ranking}</b>
              <span>{tf.rankingAyuda}</span>
            </span>
          </label>
        </>
      )}

      <Resultado estado={estado} />
      <div className="pie-form">
        <Link className="btn btn-secundario" href={props.volver}>
          {tf.cancelar}
        </Link>
        <button type="submit" className="btn btn-primario" disabled={pendiente} aria-busy={pendiente}>
          {pendiente ? tf.guardando : d ? tf.guardar : tf.publicar}
        </button>
      </div>
    </form>
  );
}
