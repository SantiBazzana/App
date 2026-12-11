"use client";

import {
  agruparConSiguiente,
  EQUIPAMIENTOS,
  etiquetas,
  MAX_EJERCICIOS_RUTINA,
  MAX_NOMBRE_RUTINA,
  MAX_NOTAS_EJERCICIO_RUTINA,
  MAX_NOTAS_RUTINA,
  moverEjercicio,
  normalizarSuperseries,
  quitarDeSuperserie,
  segmentosDeRutina,
  type UnidadPeso,
} from "@app/shared";
import Link from "next/link";
import { startTransition, useActionState, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { buscarEjerciciosRutinaAccion, guardarRutinaAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { Resultado } from "@/componentes/plataforma/FormularioAccion";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { camposDeFila, ejercicioParaGuardar, erroresDeFilas, filaNueva, type CampoObjetivo, type FilaEditor } from "@/lib/panel/editor-rutina";
import type { EjercicioParaRutina, TipoEditable } from "@/lib/panel/rutinas";
import { Dialogo, useCerrarDialogo } from "./Dialogo";
import { Icono } from "./Icono";

/**
 * Editor de rutinas del panel (C-39, mockups 4 y 5, design D7). Arma la lista completa y la manda en un
 * solo paso a `guardar_rutina_panel`. Valida con el mismo esquema que la app; el peso se tipea en la
 * unidad de la persona y se guarda en kg (regla dura 7).
 */

const t = textos.panel.rutinas;
const te = t.editor;
const ts = t.selector;
const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const INICIAL: EstadoAccion = { ok: null, mensaje: null };

export interface PropsEditor {
  slug: string;
  rutinaId: string | null;
  tipos: readonly TipoEditable[];
  tipoInicial: TipoEditable;
  nombre: string;
  notas: string;
  filas: FilaEditor[];
  unidad: UnidadPeso;
  asignadas: number;
  /** Adónde vuelve "Cancelar". */
  volver: string;
  migas: ReactNode;
}

const detalleDe = (e: Pick<EjercicioParaRutina, "equipamiento" | "musculoPrimario">) =>
  `${etiquetas.equipamiento[e.equipamiento]} · ${etiquetas.musculo[e.musculoPrimario]}`;

// Selector de ejercicios (mockup 5) -----------------------------------------------------------

function SelectorEjercicios(props: { slug: string; enRutina: ReadonlySet<string>; lugar: number; onAgregar: (e: EjercicioParaRutina[]) => void }) {
  const cerrar = useCerrarDialogo();
  const [q, setQ] = useState("");
  const [equipamiento, setEquipamiento] = useState("");
  const [resultados, setResultados] = useState<EjercicioParaRutina[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [elegidos, setElegidos] = useState<EjercicioParaRutina[]>([]);
  const consulta = q.trim().length >= 2 || equipamiento !== "";

  useEffect(() => {
    if (!consulta) return;
    let vigente = true;
    const id = window.setTimeout(() => {
      setBuscando(true);
      void buscarEjerciciosRutinaAccion(props.slug, q, equipamiento).then((r) => {
        if (!vigente) return;
        setResultados(r);
        setBuscando(false);
      });
    }, 250);
    return () => {
      vigente = false;
      window.clearTimeout(id);
    };
  }, [q, equipamiento, consulta, props.slug]);

  const alternar = (e: EjercicioParaRutina) =>
    setElegidos((actuales) => (actuales.some((x) => x.id === e.id) ? actuales.filter((x) => x.id !== e.id) : [...actuales, e]));
  const lleno = elegidos.length >= props.lugar;

  return (
    <div className="form-col">
      <div className="filtros">
        <label className="busca">
          <span className="solo-lector">{ts.buscar}</span>
          <Icono nombre="lupa" />
          <input className="control" type="search" value={q} onChange={(e) => setQ(e.target.value)}
            // El selector vive dentro del formulario del editor: Enter no tiene que guardar la rutina.
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
            placeholder={ts.buscar}
            autoFocus
          />
        </label>
        <select className="control" aria-label={ts.equipamiento} value={equipamiento} onChange={(e) => setEquipamiento(e.target.value)}>
          <option value="">{ts.todoEquipamiento}</option>
          {EQUIPAMIENTOS.map((x) => (
            <option key={x} value={x}>
              {etiquetas.equipamiento[x]}
            </option>
          ))}
        </select>
      </div>
      {!consulta ? (
        <p className="sm muted">{ts.escribi}</p>
      ) : buscando && resultados.length === 0 ? (
        <p className="sm muted" role="status">
          {ts.buscando}
        </p>
      ) : resultados.length === 0 ? (
        <p className="sm muted">{ts.sinResultados}</p>
      ) : (
        <div className="lista-opciones">
          {resultados.map((e) => {
            const elegido = elegidos.some((x) => x.id === e.id);
            const ya = props.enRutina.has(e.id);
            return (
              <label key={e.id} className="opcion">
                <input type="checkbox" checked={elegido} disabled={!elegido && lleno} onChange={() => alternar(e)} />
                <span className="txt">
                  <b>{e.nombre}</b>
                  <span className="xs muted">{detalleDe(e)}</span>
                </span>
                <span className="ambito">
                  {e.ambito === "global" ? ts.general : ts.delGimnasio}
                  {ya ? ` · ${ts.yaEsta}` : ""}
                </span>
              </label>
            );
          })}
        </div>
      )}
      {lleno && props.lugar < MAX_EJERCICIOS_RUTINA ? <p className="xs muted">{te.maximo}</p> : null}
      <div className="dialogo-pie">
        <span className="contador num" role="status">
          {ts.elegidos(elegidos.length)}
        </span>
        <button type="button" className="btn btn-secundario" onClick={cerrar}>
          {te.cancelar}
        </button>
        <button
          type="button"
          className="btn btn-primario"
          disabled={elegidos.length === 0}
          onClick={() => {
            props.onAgregar(elegidos);
            cerrar();
          }}
        >
          {ts.agregar(elegidos.length)}
        </button>
      </div>
    </div>
  );
}

// Un ejercicio del editor ----------------------------------------------------------------

type Campo = "series" | "repsMin" | "repsMax" | "peso" | "duracion" | "distancia" | "descanso" | "notas";

function Numero(props: { id: string; valor: string; etiqueta: string; sufijo?: string; decimal?: boolean; invalido: boolean; onCambio: (v: string) => void }) {
  const input = (
    <input
      id={props.id}
      className="control num"
      inputMode={props.decimal ? "decimal" : "numeric"}
      value={props.valor}
      aria-label={props.etiqueta}
      aria-invalid={props.invalido || undefined}
      onChange={(e) => props.onCambio(e.target.value)}
    />
  );
  return props.sufijo ? (
    <div className="unidad-campo">
      {input}
      <span aria-hidden="true">{props.sufijo}</span>
    </div>
  ) : (
    input
  );
}

function EjercicioEditor(props: {
  f: FilaEditor;
  i: number;
  total: number;
  unidad: UnidadPeso;
  error: string | undefined;
  enGrupo: boolean;
  onCambio: (campo: Campo, valor: string) => void;
  onMover: (hasta: number) => void;
  onQuitar: () => void;
  onAgrupar: () => void;
  onDesagrupar: () => void;
}) {
  const { f, i } = props;
  const id = `ej-${f.clave}`;
  const campos = camposDeFila(f.tipoEjercicio);
  const conError = Boolean(props.error) || f.borrado;
  const objetivo = (c: CampoObjetivo) => {
    switch (c) {
      case "reps":
        return (
          <div key={c} className="campo-p">
            <span aria-hidden="true">{te.reps}</span>
            <div className="rango">
              <Numero id={`${id}-reps-min`} valor={f.repsMin} etiqueta={`${te.reps} · ${te.repsMin} · ${f.nombre}`} invalido={Boolean(props.error)} onCambio={(v) => props.onCambio("repsMin", v)} />
              <span className="muted" aria-hidden="true">
                {te.a}
              </span>
              <Numero id={`${id}-reps-max`} valor={f.repsMax} etiqueta={`${te.reps} · ${te.repsMax} · ${f.nombre}`} invalido={Boolean(props.error)} onCambio={(v) => props.onCambio("repsMax", v)} />
            </div>
          </div>
        );
      case "peso":
        return (
          <div key={c} className="campo-p">
            <span aria-hidden="true">{te.peso}</span>
            <Numero id={`${id}-peso`} valor={f.peso} etiqueta={`${te.peso} (${props.unidad}) · ${f.nombre}`} sufijo={props.unidad} decimal invalido={false} onCambio={(v) => props.onCambio("peso", v)} />
          </div>
        );
      case "duracion":
        return (
          <div key={c} className="campo-p">
            <span aria-hidden="true">{te.duracion}</span>
            <Numero id={`${id}-duracion`} valor={f.duracion} etiqueta={`${te.duracion} (${te.segundos}) · ${f.nombre}`} sufijo={te.segundos} invalido={false} onCambio={(v) => props.onCambio("duracion", v)} />
          </div>
        );
      case "distancia":
        return (
          <div key={c} className="campo-p">
            <span aria-hidden="true">{te.distancia}</span>
            <Numero id={`${id}-distancia`} valor={f.distancia} etiqueta={`${te.distancia} (${te.metros}) · ${f.nombre}`} sufijo={te.metros} decimal invalido={false} onCambio={(v) => props.onCambio("distancia", v)} />
          </div>
        );
    }
  };
  return (
    <div className="ej-editor" data-error={conError || undefined}>
      <div className="fila-sup">
        <div className="mover">
          <button type="button" aria-label={te.subir(f.nombre)} disabled={i === 0} onClick={() => props.onMover(i - 1)}>
            <Icono nombre="arriba" />
          </button>
          <button type="button" aria-label={te.bajar(f.nombre)} disabled={i === props.total - 1} onClick={() => props.onMover(i + 1)}>
            <Icono nombre="abajo" />
          </button>
        </div>
        <div className="txt">
          <b>{f.nombre}</b>
          <div className="xs muted">{f.detalle}</div>
        </div>
        <button type="button" className="icono-boton" aria-label={te.quitar(f.nombre)} onClick={props.onQuitar}>
          <Icono nombre="papelera" />
        </button>
      </div>
      <div className="objetivos">
        <div className="campo-p">
          <span aria-hidden="true">{te.series}</span>
          <Numero id={`${id}-series`} valor={f.series} etiqueta={`${te.series} · ${f.nombre}`} invalido={false} onCambio={(v) => props.onCambio("series", v)} />
        </div>
        {campos.map(objetivo)}
        <div className="campo-p">
          <span aria-hidden="true">{te.descanso}</span>
          <Numero id={`${id}-descanso`} valor={f.descanso} etiqueta={`${te.descanso} (${te.segundos}) · ${f.nombre}`} sufijo={te.segundos} invalido={false} onCambio={(v) => props.onCambio("descanso", v)} />
        </div>
        <div className="campo-p notas-ej">
          <span aria-hidden="true">{te.notasEjercicio}</span>
          <input
            className="control"
            value={f.notas}
            maxLength={MAX_NOTAS_EJERCICIO_RUTINA}
            placeholder={te.notasPlaceholder}
            aria-label={`${te.notasEjercicio} · ${f.nombre}`}
            onChange={(e) => props.onCambio("notas", e.target.value)}
          />
        </div>
      </div>
      {f.borrado ? (
        <span className="error-ej" role="alert">
          <Icono nombre="alerta" />
          {te.ejercicioBorrado}
        </span>
      ) : props.error ? (
        <span className="error-ej" role="alert">
          <Icono nombre="alerta" />
          {props.error}
        </span>
      ) : null}
      {props.enGrupo ? (
        <div className="agrupar">
          <button type="button" onClick={props.onDesagrupar}>
            {te.quitarGrupo}
          </button>
        </div>
      ) : i < props.total - 1 ? (
        <div className="agrupar">
          <button type="button" onClick={props.onAgrupar}>
            {te.agrupar}
          </button>
        </div>
      ) : null}
    </div>
  );
}

// Editor ---------------------------------------------------------------------------------

export function EditorRutina(props: PropsEditor) {
  const [estado, enviar, pendiente] = useActionState(guardarRutinaAccion, INICIAL);
  const [nombre, setNombre] = useState(props.nombre);
  const [notas, setNotas] = useState(props.notas);
  const [tipo, setTipo] = useState<TipoEditable>(props.tipoInicial);
  const [filas, setFilas] = useState<FilaEditor[]>(props.filas);
  const [sucio, setSucio] = useState(false);
  const [intento, setIntento] = useState(false);
  const contador = useRef(0);

  // Aviso del navegador al cerrar o recargar con cambios sin guardar (D7).
  useEffect(() => {
    if (!sucio) return;
    const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  const cambiarFilas = (nuevas: FilaEditor[]) => {
    setFilas(nuevas);
    setSucio(true);
  };
  const errores = useMemo(() => erroresDeFilas(filas, props.unidad), [filas, props.unidad]);
  const nombreVacio = nombre.trim() === "";
  const cantidadErrores = errores.size + filas.filter((f) => f.borrado && !errores.has(f.clave)).length + (intento && nombreVacio ? 1 : 0);
  const ejercicios = JSON.stringify(filas.map((f) => ejercicioParaGuardar(f, props.unidad)));

  const agregar = (nuevos: EjercicioParaRutina[]) =>
    cambiarFilas([
      ...filas,
      ...nuevos.map((e) =>
        filaNueva({ ejercicioId: e.id, nombre: e.nombre, detalle: detalleDe(e), tipoEjercicio: e.tipo, borrado: false }, `n${contador.current++}`),
      ),
    ]);

  // Sin `action`: React resetearía el formulario al terminar y un error del servidor dejaría los campos desincronizados.
  const alEnviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIntento(true);
    if (nombreVacio || errores.size > 0 || filas.some((f) => f.borrado)) return;
    const datos = new FormData(e.currentTarget);
    setSucio(false);
    startTransition(() => enviar(datos));
  };

  const confirmarSalida = (e: MouseEvent) => {
    if (sucio && !window.confirm(te.salirSinGuardar)) e.preventDefault();
  };

  const editor = (i: number) => {
    const f = filas[i];
    if (!f) return null;
    return (
      <EjercicioEditor
        key={f.clave}
        f={f}
        i={i}
        total={filas.length}
        unidad={props.unidad}
        error={errores.get(f.clave)}
        enGrupo={f.grupoSuperserie !== null}
        onCambio={(campo, valor) => cambiarFilas(filas.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)))}
        onMover={(hasta) => cambiarFilas(moverEjercicio(filas, i, hasta))}
        onQuitar={() => cambiarFilas(normalizarSuperseries(filas.filter((_, j) => j !== i)))}
        onAgrupar={() => cambiarFilas(agruparConSiguiente(filas, i))}
        onDesagrupar={() => cambiarFilas(quitarDeSuperserie(filas, i))}
      />
    );
  };

  let grupo = 0;
  const lugar = MAX_EJERCICIOS_RUTINA - filas.length;
  const nuevaRutina = props.rutinaId === null;

  return (
    <form onSubmit={alEnviar} noValidate>
      <input type="hidden" name="cadena" value={props.slug} />
      <input type="hidden" name="rutinaId" value={props.rutinaId ?? ""} />
      <input type="hidden" name="tipo" value={tipo} />
      <input type="hidden" name="ejercicios" value={ejercicios} />
      {props.migas}
      <div className="cab">
        <div>
          <h1>{nuevaRutina ? (tipo === "plantilla_gimnasio" ? te.tituloNuevaPlantilla : te.tituloNueva) : te.tituloEditar}</h1>
          <p className="muted">{t.tiposLargos[tipo]}</p>
        </div>
      </div>
      {props.asignadas > 0 ? (
        <div className="nota nota-aviso nota-bloque">
          <Icono nombre="alerta" />
          <div>
            <b>{te.avisoAsignadaTitulo(props.asignadas)}</b>
            {te.avisoAsignadaTexto(props.asignadas)}
          </div>
        </div>
      ) : null}
      <div className="editor">
        <div className="caja form-col">
          <div className="campo-p">
            <label htmlFor="rutina-nombre">{te.nombre}</label>
            <input
              id="rutina-nombre"
              className="control"
              value={nombre}
              maxLength={MAX_NOMBRE_RUTINA}
              required
              aria-invalid={intento && nombreVacio ? true : undefined}
              aria-describedby="rutina-nombre-ayuda"
              onChange={(e) => {
                setNombre(e.target.value);
                setSucio(true);
              }}
            />
            <span id="rutina-nombre-ayuda" className="ayuda num">
              {intento && nombreVacio ? <span className="nota-error-texto">{textos.plataforma.errores.NOMBRE_RUTINA_INVALIDO} </span> : null}
              {te.caracteres(nombre.length, MAX_NOMBRE_RUTINA)}
            </span>
          </div>
          {nuevaRutina && props.tipos.length > 1 ? (
            <div className="campo-p">
              <label htmlFor="rutina-tipo">{te.tipo}</label>
              <select id="rutina-tipo" className="control" value={tipo} aria-describedby="rutina-tipo-ayuda" onChange={(e) => setTipo(props.tipos.find((x) => x === e.target.value) ?? tipo)}>
                {props.tipos.map((x) => (
                  <option key={x} value={x}>
                    {t.tiposLargos[x]}
                  </option>
                ))}
              </select>
              <span id="rutina-tipo-ayuda" className="ayuda">
                {te.tipoFijo}
              </span>
            </div>
          ) : null}
          <div className="campo-p">
            <label htmlFor="rutina-notas">
              {te.notas} <span className="muted">{te.opcional}</span>
            </label>
            <textarea
              id="rutina-notas"
              className="control"
              name="notas"
              rows={3}
              maxLength={MAX_NOTAS_RUTINA}
              value={notas}
              onChange={(e) => {
                setNotas(e.target.value);
                setSucio(true);
              }}
            />
          </div>
          <input type="hidden" name="nombre" value={nombre} />
        </div>

        <div className="seccion-cab">
          <h2>
            {te.ejercicios} <span className="muted sm num">{te.cuenta(filas.length, MAX_EJERCICIOS_RUTINA)}</span>
          </h2>
          {lugar > 0 ? (
            <Dialogo
              claseBoton="btn btn-secundario btn-chico"
              boton={
                <>
                  <Icono nombre="mas" />
                  {te.agregarEjercicios}
                </>
              }
              titulo={ts.titulo}
            >
              <SelectorEjercicios slug={props.slug} enRutina={new Set(filas.map((f) => f.ejercicioId))} lugar={lugar} onAgregar={agregar} />
            </Dialogo>
          ) : (
            <span className="xs muted">{te.maximo}</span>
          )}
        </div>

        {filas.length === 0 ? <p className="muted">{te.sinEjercicios}</p> : null}
        {segmentosDeRutina(filas).map((s) => {
          if (s.tipo === "suelto") return s.indices.map(editor);
          const letra = LETRAS[grupo++ % LETRAS.length] ?? "";
          return (
            <div key={`g-${filas[s.indices[0] ?? 0]?.clave}`} className="grupo-editor">
              <span className="etq-grupo">{s.tipo === "circuito" ? te.circuito(letra) : te.superserie(letra)}</span>
              {s.indices.map(editor)}
            </div>
          );
        })}
      </div>

      <Resultado estado={estado} />
      <div className="barra-guardar">
        <span className="estado-editor muted sm" role="status">
          {cantidadErrores > 0 ? <span className="nota-error-texto">{te.errores(cantidadErrores)}</span> : null}
          {cantidadErrores > 0 && sucio ? " · " : null}
          {sucio ? te.sinGuardar : null}
        </span>
        <Link className="btn btn-fantasma" href={props.volver} onClick={confirmarSalida}>
          {te.cancelar}
        </Link>
        <button type="submit" className="btn btn-primario" disabled={pendiente} aria-busy={pendiente}>
          {pendiente ? te.guardando : te.guardar}
        </button>
      </div>
    </form>
  );
}
