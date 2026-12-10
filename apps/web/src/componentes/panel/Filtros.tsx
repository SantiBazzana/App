"use client";

import { useRef } from "react";
import { Icono } from "./Icono";

/**
 * Búsqueda y filtros de una lista (design D9): un form GET, así la URL guarda el filtro y se puede
 * compartir. Los selectores aplican al cambiar; la búsqueda, con Enter.
 */
export function Filtros(props: {
  accion: string;
  /** Sin búsqueda, solo selectores (p. ej. la sede en Máquinas, C-38). */
  busqueda?: { nombre: string; valor: string; placeholder: string; etiqueta: string };
  selectores?: { nombre: string; etiqueta: string; valor: string; opciones: { valor: string; texto: string }[] }[];
  ocultos?: Readonly<Record<string, string>>;
}) {
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} className="filtros" role="search" action={props.accion} method="get">
      {Object.entries(props.ocultos ?? {}).map(([nombre, valor]) => (
        <input key={nombre} type="hidden" name={nombre} value={valor} />
      ))}
      {props.busqueda ? (
        <label className="busca">
          <span className="solo-lector">{props.busqueda.etiqueta}</span>
          <Icono nombre="lupa" />
          <input key={props.busqueda.valor} className="control" type="search" name={props.busqueda.nombre} defaultValue={props.busqueda.valor} placeholder={props.busqueda.placeholder} />
        </label>
      ) : null}
      {(props.selectores ?? []).map((s) => (
        <select
          key={`${s.nombre}-${s.valor}`}
          className="control"
          name={s.nombre}
          aria-label={s.etiqueta}
          defaultValue={s.valor}
          onChange={() => form.current?.requestSubmit()}
        >
          {s.opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      ))}
    </form>
  );
}
