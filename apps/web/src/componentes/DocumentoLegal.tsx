import { DOCUMENTOS_LEGALES } from "@app/shared";
import Link from "next/link";
import { LogoProvisorio } from "@/componentes/LogoProvisorio";
import { textos } from "@/i18n/es-AR";

type Tipo = keyof typeof DOCUMENTOS_LEGALES;

const RUTAS: Record<Tipo, "/terminos" | "/privacidad"> = { terminos: "/terminos", privacidad: "/privacidad" };

const fecha = (iso: string) => {
  const [a, m, d] = iso.split("-");
  return `${Number(d)}/${Number(m)}/${a}`;
};

/**
 * /terminos y /privacidad (C-06 D6, mockup 9): públicas y estáticas, desde los textos de
 * `@app/shared`, los mismos que muestra la app.
 */
export function DocumentoLegal({ tipo }: { tipo: Tipo }) {
  const doc = DOCUMENTOS_LEGALES[tipo];
  const t = textos.legal;
  return (
    <>
      <header className="panel-top">
        <LogoProvisorio chico />
        <Link className="enlace" href="/login">{t.ingresar}</Link>
      </header>
      <div className="legal">
        <nav aria-label={t.documentos} className="legal-indice">
          {(Object.keys(RUTAS) as Tipo[]).map((otro) => (
            <Link key={otro} href={RUTAS[otro]} aria-current={otro === tipo ? "page" : undefined}>
              {DOCUMENTOS_LEGALES[otro].titulo}
            </Link>
          ))}
        </nav>
        <article className="legal-texto">
          {doc.provisorio ? <span className="marca-provisorio">{t.provisorio}</span> : null}
          <h1>{doc.titulo}</h1>
          <p className="legal-version">{t.version.replace("{version}", doc.version).replace("{fecha}", fecha(doc.actualizado))}</p>
          {doc.secciones.map((s) => (
            <section key={s.titulo}>
              <h2>{s.titulo}</h2>
              {s.parrafos.map((p) => <p key={p}>{p}</p>)}
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
