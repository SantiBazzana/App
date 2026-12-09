"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { textos } from "@/i18n/es-AR";
import { seccionesVisibles, type RolDeStaff } from "@/lib/panel/secciones";
import { Icono } from "./Icono";

const t = textos.panel;

/** Navegación por rol (design D4): las secciones sin páginas van con "Pronto" y sin enlace. */
export function NavegacionPanel({ slug, roles, pie = true }: { slug: string; roles: RolDeStaff[]; pie?: boolean }) {
  const ruta = usePathname();
  const base = `/panel/${slug}`;
  return (
    <nav className="lateral" aria-label={t.navegacion}>
      {seccionesVisibles(roles).map((s) => {
        const href = s.ruta ? `${base}/${s.ruta}` : base;
        const activa = s.ruta ? ruta.startsWith(href) : ruta === base;
        return s.disponible ? (
          <Link key={s.id} className="nav-item" href={href} aria-current={activa ? "page" : undefined}>
            <Icono nombre={s.id} />
            {t.secciones[s.id]}
          </Link>
        ) : (
          <span key={s.id} className="nav-item pronto" aria-disabled="true">
            <Icono nombre={s.id} />
            {t.secciones[s.id]}
            <span className="pill">{t.pronto}</span>
          </span>
        );
      })}
      {pie ? <div className="pie xs muted">{t.pieNavegacion}</div> : null}
    </nav>
  );
}

/** En el teléfono (< 1024 px), la navegación va en un panel lateral modal (design D9). */
export function MenuMovil(props: { slug: string; roles: RolDeStaff[]; cabecera: React.ReactNode; quien: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const ruta = usePathname();
  useEffect(() => {
    dialogo.current?.close();
  }, [ruta]);
  return (
    <>
      <button className="btn btn-secundario btn-chico boton-menu" type="button" aria-label={t.abrirMenu} onClick={() => dialogo.current?.showModal()}>
        <Icono nombre="menu" />
      </button>
      <dialog ref={dialogo} className="menu-movil" aria-label={t.navegacion} onClick={(e) => e.target === dialogo.current && dialogo.current.close()}>
        <div className="hoja">
          <div className="hoja-cab">
            {props.cabecera}
            <button className="btn btn-chico" type="button" aria-label={t.cerrarMenu} onClick={() => dialogo.current?.close()}>
              <Icono nombre="cerrar" />
            </button>
          </div>
          <p className="xs muted quien">{props.quien}</p>
          <NavegacionPanel slug={props.slug} roles={props.roles} pie={false} />
        </div>
      </dialog>
    </>
  );
}
