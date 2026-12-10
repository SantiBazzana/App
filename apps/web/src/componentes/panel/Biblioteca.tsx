"use client";

import { etiquetas, MUSCULOS, type Musculo } from "@app/shared";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { sugerirEjerciciosAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { textos } from "@/i18n/es-AR";
import type { EjercicioChico } from "@/lib/panel/biblioteca";
import { fotoValida, MAX_EJERCICIOS_POR_MAQUINA as MAX_EJERCICIOS, TIPOS_DE_FOTO } from "@/lib/panel/biblioteca-limites";
import { Icono } from "./Icono";

/**
 * Piezas interactivas de la Biblioteca (C-38, mockups 2 y 4): músculos del ejercicio, ejercicios y foto
 * de la máquina, y el botón de imprimir. Mandan su valor en campos ocultos del formulario del diálogo.
 */

const tb = textos.panel.biblioteca;

/** Músculo primario y secundarios (sin repetir el primario, RN-EJ-04). */
export function CamposMusculos({ id, primario, secundarios }: { id: string; primario: Musculo; secundarios: readonly Musculo[] }) {
  const [elegido, setElegido] = useState<Musculo>(primario);
  const [lista, setLista] = useState<Musculo[]>(secundarios.filter((m) => m !== primario));
  const disponibles = MUSCULOS.filter((m) => m !== elegido && !lista.includes(m));
  const t = tb.ejercicio;
  return (
    <>
      <div className="campo-p">
        <label htmlFor={`${id}-primario`}>{t.primario}</label>
        <select
          id={`${id}-primario`}
          className="control"
          name="musculoPrimario"
          value={elegido}
          onChange={(e) => {
            const m = e.target.value as Musculo;
            setElegido(m);
            setLista((l) => l.filter((x) => x !== m));
          }}
        >
          {MUSCULOS.map((m) => (
            <option key={m} value={m}>
              {etiquetas.musculo[m]}
            </option>
          ))}
        </select>
      </div>
      <div className="campo-p">
        <label htmlFor={`${id}-secundario`}>{t.secundarios}</label>
        {lista.length > 0 ? (
          <ul className="chips" aria-label={t.secundarios}>
            {lista.map((m) => (
              <li key={m} className="chip">
                {etiquetas.musculo[m]}
                <input type="hidden" name="secundario" value={m} />
                <button type="button" className="chip-quitar" aria-label={tb.maquina.quitar(etiquetas.musculo[m])} onClick={() => setLista((l) => l.filter((x) => x !== m))}>
                  <Icono nombre="cerrar" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <select
          id={`${id}-secundario`}
          className="control"
          value=""
          aria-describedby={`${id}-secundario-ayuda`}
          onChange={(e) => {
            const m = e.target.value as Musculo;
            if (m) setLista((l) => [...l, m]);
          }}
        >
          <option value="">{tb.maquina.sumar}…</option>
          {disponibles.map((m) => (
            <option key={m} value={m}>
              {etiquetas.musculo[m]}
            </option>
          ))}
        </select>
        <span id={`${id}-secundario-ayuda`} className="ayuda">
          {t.secundariosAyuda}
        </span>
      </div>
    </>
  );
}

/** Ejercicios de la máquina: chips para quitar y un buscador de generales y del gimnasio (hasta 20). */
export function EjerciciosDeMaquina({ cadena, iniciales }: { cadena: string; iniciales: readonly EjercicioChico[] }) {
  const id = useId();
  const t = tb.maquina;
  const [elegidos, setElegidos] = useState<EjercicioChico[]>([...iniciales]);
  const [texto, setTexto] = useState("");
  const [sugerencias, setSugerencias] = useState<EjercicioChico[] | null>(null);
  const [buscando, empezar] = useTransition();
  const pedido = useRef(0);

  useEffect(() => {
    const busqueda = texto.trim();
    if (busqueda.length < 2) return;
    const n = ++pedido.current;
    const espera = window.setTimeout(() => {
      empezar(async () => {
        const r = await sugerirEjerciciosAccion(cadena, busqueda);
        if (n === pedido.current) setSugerencias(r);
      });
    }, 250);
    return () => window.clearTimeout(espera);
  }, [texto, cadena]);

  const lleno = elegidos.length >= MAX_EJERCICIOS;
  const visibles = texto.trim().length < 2 ? [] : (sugerencias ?? []).filter((s) => !elegidos.some((e) => e.id === s.id));
  return (
    <div className="campo-p">
      <label htmlFor={`${id}-buscar`}>
        {t.ejercicios} <span className="muted">{t.ejerciciosCuenta(elegidos.length, MAX_EJERCICIOS)}</span>
      </label>
      {elegidos.length > 0 ? (
        <ul className="chips" aria-label={t.ejercicios}>
          {elegidos.map((e) => (
            <li key={e.id} className="chip">
              {e.nombre}
              <input type="hidden" name="ejercicio" value={e.id} />
              <button type="button" className="chip-quitar" aria-label={t.quitar(e.nombre)} onClick={() => setElegidos((l) => l.filter((x) => x.id !== e.id))}>
                <Icono nombre="cerrar" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <input
        id={`${id}-buscar`}
        className="control"
        type="search"
        value={texto}
        disabled={lleno}
        placeholder={t.buscarEjercicios}
        aria-describedby={`${id}-ayuda`}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          // Enter no manda el formulario del diálogo mientras se busca.
          if (e.key === "Enter") e.preventDefault();
        }}
      />
      <span id={`${id}-ayuda`} className="ayuda" aria-live="polite">
        {lleno ? t.maximo(MAX_EJERCICIOS) : buscando ? t.buscando : texto.trim().length >= 2 && sugerencias && visibles.length === 0 ? t.sinSugerencias : ""}
      </span>
      {visibles.length > 0 ? (
        <ul className="sugerencias" aria-label={t.buscarEjercicios}>
          {visibles.map((s) => (
            <li key={s.id}>
              <span>
                {s.nombre} <span className="muted xs">· {s.ambito === "global" ? t.ambitoGeneral : t.ambitoGimnasio}</span>
              </span>
              <button
                type="button"
                className="btn btn-fantasma btn-chico"
                aria-label={`${t.sumar} ${s.nombre}`}
                onClick={() => {
                  setElegidos((l) => (l.length >= MAX_EJERCICIOS ? l : [...l, s]));
                  setTexto("");
                  setSugerencias(null);
                }}
              >
                <Icono nombre="mas" />
                {t.sumar}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Foto opcional de la máquina: vista previa, validación en el navegador y "Quitar foto". */
export function FotoDeMaquina({ fotoUrl, nombre }: { fotoUrl: string | null; nombre: string }) {
  const id = useId();
  const t = tb.maquina;
  const archivo = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<string | null>(fotoUrl);
  const [quitar, setQuitar] = useState(false);
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => () => {
    if (previa?.startsWith("blob:")) URL.revokeObjectURL(previa);
  }, [previa]);

  return (
    <div className="campo-p">
      <span className="etiqueta" id={`${id}-etq`}>
        {t.foto} <span className="muted">{tb.ejercicio.opcional}</span>
      </span>
      <div className={error ? "zona-foto con-error" : "zona-foto"}>
        <span className="foto-mini">
          {/* eslint-disable-next-line @next/next/no-img-element -- foto pública de Storage o vista local del archivo elegido */}
          {previa ? <img src={previa} alt={tb.maquinas.fotoDe(nombre || t.foto)} /> : <Icono nombre="camara" />}
        </span>
        <div>
          <b className="sm">{previa ? (nombreArchivo ?? t.foto) : t.sinFoto}</b>
          <p className={error ? "xs nota-error-texto" : "xs muted"} id={`${id}-ayuda`} role={error ? "alert" : undefined}>
            {error ? t.fotoInvalida : t.fotoAyuda}
          </p>
          <div className="grupo-botones">
            <label className="btn btn-secundario btn-chico">
              <Icono nombre="subir" />
              {previa ? t.cambiarFoto : t.subirFoto}
              <input
                ref={archivo}
                className="archivo-oculto"
                type="file"
                name="foto"
                accept={TIPOS_DE_FOTO.join(",")}
                aria-describedby={`${id}-ayuda`}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (!fotoValida(f)) {
                    setError(true);
                    e.target.value = "";
                    return;
                  }
                  setError(false);
                  setQuitar(false);
                  setNombreArchivo(f.name);
                  setPrevia(URL.createObjectURL(f));
                }}
              />
            </label>
            {previa ? (
              <button
                type="button"
                className="btn btn-fantasma btn-chico"
                onClick={() => {
                  if (archivo.current) archivo.current.value = "";
                  setPrevia(null);
                  setNombreArchivo(null);
                  setQuitar(true);
                }}
              >
                {t.quitarFoto}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      <input type="hidden" name="quitarFoto" value={quitar ? "1" : "0"} />
    </div>
  );
}

export function BotonImprimir({ children }: { children: string }) {
  return (
    <button type="button" className="btn btn-primario" onClick={() => window.print()}>
      <Icono nombre="imprimir" />
      {children}
    </button>
  );
}
