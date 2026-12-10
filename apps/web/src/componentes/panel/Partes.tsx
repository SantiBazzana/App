import Link from "next/link";
import type { ReactNode } from "react";
import { textos } from "@/i18n/es-AR";
import { Icono } from "./Icono";

/**
 * Piezas de servidor de las secciones de C-36 (design D9): pestañas, paginación, chips de sede y
 * persona con email. Solo tokens (panel.css); los textos vienen de i18n.
 */

export function Pestanas(props: { etiqueta: string; actual: string; items: { id: string; texto: string; href: string; cuenta?: number | null }[] }) {
  return (
    <nav className="pestanas" aria-label={props.etiqueta}>
      {props.items.map((p) => (
        <Link key={p.id} className="pestana" href={p.href} aria-current={p.id === props.actual ? "page" : undefined}>
          {p.texto}
          {p.cuenta ? <span className="cuenta">{p.cuenta}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

export function Paginacion(props: { texto: string; anterior: string | null; siguiente: string | null }) {
  const t = textos.panel.comun;
  const boton = (href: string | null, etiqueta: string, icono: "izq" | "der") =>
    href ? (
      <Link className="btn btn-secundario btn-chico" href={href} aria-label={etiqueta}>
        <Icono nombre={icono} />
      </Link>
    ) : (
      <span className="btn btn-secundario btn-chico" aria-disabled="true" aria-label={etiqueta} role="link">
        <Icono nombre={icono} />
      </span>
    );
  return (
    <div className="paginacion">
      <span className="num">{props.texto}</span>
      {props.anterior || props.siguiente ? (
        <span className="grupo-botones">
          {boton(props.anterior, t.anterior, "izq")}
          {boton(props.siguiente, t.siguiente, "der")}
        </span>
      ) : null}
    </div>
  );
}

export function ChipsDeSede({ sedes }: { sedes: string[] }) {
  return (
    <span className="chips-sede">
      {sedes.map((s) => (
        <span key={s} className="chip-sede">
          {s}
        </span>
      ))}
    </span>
  );
}

export function PersonaCelda({ nombre, detalle }: { nombre: string; detalle?: string | null }) {
  return (
    <span className="persona-celda">
      <b>{nombre}</b>
      {detalle ? <span>{detalle}</span> : null}
    </span>
  );
}

export function Cabecera(props: { titulo: string; bajada: string; children?: ReactNode }) {
  return (
    <div className="cab">
      <div>
        <h1>{props.titulo}</h1>
        <p className="muted">{props.bajada}</p>
      </div>
      {props.children}
    </div>
  );
}

export function Volver({ href, texto }: { href: string; texto: string }) {
  return (
    <Link className="volver" href={href}>
      <Icono nombre="flecha" />
      {texto}
    </Link>
  );
}
