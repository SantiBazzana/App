import Link from "next/link";
import type { ReactNode } from "react";
import { cerrarSesion } from "@/app/(panel)/panel/acciones";
import { textos } from "@/i18n/es-AR";
import type { CadenaDelPanel, PersonaDelPanel } from "@/lib/panel/contexto";
import type { CadenaDelStaff } from "@/lib/panel/entrada";
import { estiloDeMarca, inicial } from "@/lib/panel/marca";
import { rolPrincipal } from "@/lib/panel/secciones";
import { Icono } from "./Icono";

const t = textos.panel;

/** Logo de la cadena o, si no tiene, su inicial sobre el acento (design D6). */
export function LogoCadena({ cadena, chico = false }: { cadena: Pick<CadenaDelPanel, "nombre" | "logoUrl">; chico?: boolean }) {
  return (
    <span className={chico ? "logo-cadena chico" : "logo-cadena"}>
      {cadena.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo público de Storage, tamaño fijo y chico
        <img src={cadena.logoUrl} alt={t.logoDe(cadena.nombre)} />
      ) : (
        <span aria-hidden="true">{inicial(cadena.nombre)}</span>
      )}
    </span>
  );
}

export function MarcaCadena({ cadena }: { cadena: CadenaDelPanel }) {
  return (
    <div className="marca-cadena">
      <LogoCadena cadena={cadena} />
      <b>{cadena.nombre}</b>
    </div>
  );
}

/** Muestra con el color de otra cadena: sus propios tokens --brand-* en línea. */
export function MiniCadena({ cadena, grande = false }: { cadena: CadenaDelStaff; grande?: boolean }) {
  return (
    <span className={grande ? "mini grande" : "mini"} style={estiloDeMarca(cadena.colorAcento, "oscuro")} aria-hidden="true">
      {inicial(cadena.nombre)}
    </span>
  );
}

export function etiquetaDeRol(cadena: CadenaDelStaff): string {
  const rol = rolPrincipal(cadena.roles);
  return rol ? t.roles[rol] : "";
}

/** Selector de cadena activa (design D5): solo con dos cadenas o más. */
export function SelectorCadena({ actual, cadenas }: { actual: CadenaDelPanel; cadenas: CadenaDelStaff[] }) {
  return (
    <details className="sel-cadena">
      <summary aria-label={`${t.selector.boton}: ${actual.nombre}`}>
        <LogoCadena cadena={actual} chico />
        <span>{actual.nombre}</span>
        <Icono nombre="abajo" />
      </summary>
      <div className="lista-cadenas">
        <p className="xs muted">{t.selector.tusCadenas}</p>
        {cadenas.map((c) => (
          <Link key={c.id} className="op-cadena" href={`/panel/${c.slug}`} aria-current={c.slug === actual.slug ? "true" : undefined}>
            <MiniCadena cadena={c} />
            <span className="txt">
              <b>{c.nombre}</b>
              <span className="xs muted">{etiquetaDeRol(c)}</span>
            </span>
            {c.slug === actual.slug ? (
              <span className="tilde">
                <Icono nombre="tilde" />
              </span>
            ) : null}
          </Link>
        ))}
      </div>
    </details>
  );
}

export function BotonCerrarSesion({ conTexto = "escritorio" }: { conTexto?: "escritorio" | "siempre" }) {
  return (
    <form action={cerrarSesion}>
      <button className={conTexto === "siempre" ? "btn btn-secundario btn-chico" : "btn btn-chico"} type="submit" aria-label={t.cerrarSesion}>
        <Icono nombre="salir" />
        <span className={conTexto === "siempre" ? undefined : "solo-escritorio"}>{t.cerrarSesion}</span>
      </button>
    </form>
  );
}

/** Barra superior del panel de una cadena. */
export function BarraSuperior(props: {
  cadena: CadenaDelPanel;
  persona: PersonaDelPanel;
  rol: string | null;
  cadenas?: CadenaDelStaff[];
  menu?: ReactNode;
}) {
  const { cadena, persona, cadenas = [] } = props;
  return (
    <header className="top">
      <div className="top-izq">
        {props.menu}
        {cadenas.length > 1 ? <SelectorCadena actual={cadena} cadenas={cadenas} /> : <MarcaCadena cadena={cadena} />}
      </div>
      <div className="top-der">
        {persona.esSuperadmin ? (
          <Link className="btn btn-secundario btn-chico solo-escritorio" href="/plataforma">
            {t.plataforma}
          </Link>
        ) : null}
        <span className="persona">
          <b>{persona.nombre ?? persona.email}</b>
          {props.rol ? <span className="xs">{props.rol}</span> : null}
        </span>
        <BotonCerrarSesion />
      </div>
    </header>
  );
}
