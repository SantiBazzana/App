import type { ReactNode } from "react";
import { Icono, type NombreIcono } from "./Icono";

/**
 * Componentes base del panel (design D8), con tokens del design system. Los textos llegan por props
 * desde `i18n/es-AR.ts`. En C-35 los usa Inicio; las secciones de C-36 en adelante, el resto.
 */

export type TipoInsignia = "ok" | "aviso" | "error" | "info" | "neutra" | "acento";

export function Insignia({ tipo, children }: { tipo: TipoInsignia; children: ReactNode }) {
  return <span className={`insignia i-${tipo}`}>{children}</span>;
}

export function EstadoVacio(props: { icono: NombreIcono; titulo: string; texto: string; accion?: ReactNode }) {
  return (
    <div className="vacio-p">
      <span className="burbuja">
        <Icono nombre={props.icono} />
      </span>
      <b>{props.titulo}</b>
      <p>{props.texto}</p>
      {props.accion}
    </div>
  );
}

export function Nota({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="nota nota-info">
      <div>
        <b>{titulo}</b>
        {children}
      </div>
    </div>
  );
}

/** Campo con etiqueta, ayuda y error accesibles (`aria-invalid`, `aria-describedby`). */
export function Campo(props: { id: string; etiqueta: string; ayuda?: string; error?: string; children: (aria: CampoAria) => ReactNode }) {
  const ayudaId = props.ayuda ? `${props.id}-ayuda` : undefined;
  const errorId = props.error ? `${props.id}-error` : undefined;
  const describedBy = [errorId, ayudaId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="campo-p">
      <label htmlFor={props.id}>{props.etiqueta}</label>
      {props.children({ id: props.id, "aria-invalid": props.error ? true : undefined, "aria-describedby": describedBy })}
      {props.error ? (
        <span id={errorId} className="error">
          {props.error}
        </span>
      ) : null}
      {props.ayuda ? (
        <span id={ayudaId} className="ayuda">
          {props.ayuda}
        </span>
      ) : null}
    </div>
  );
}

export interface CampoAria {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
}

export interface ColumnaTabla<T> {
  clave: string;
  titulo: string;
  celda: (fila: T) => ReactNode;
  /** Columna de acciones: alineada a la derecha y sin etiqueta en el teléfono. */
  acciones?: boolean;
}

/** Tabla que en el teléfono (< 768 px) pasa a una tarjeta por fila, con la etiqueta de cada valor. */
export function Tabla<T>(props: { columnas: ColumnaTabla<T>[]; filas: T[]; clave: (fila: T) => string; titulo: string }) {
  return (
    <table className="tabla">
      <caption className="solo-lector">{props.titulo}</caption>
      <thead>
        <tr>
          {props.columnas.map((c) => (
            <th key={c.clave} scope="col" className={c.acciones ? "der" : undefined}>
              {c.titulo}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.filas.map((fila) => (
          <tr key={props.clave(fila)}>
            {props.columnas.map((c) => (
              <td key={c.clave} data-etiqueta={c.titulo} className={c.acciones ? "der" : undefined}>
                {c.celda(fila)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
