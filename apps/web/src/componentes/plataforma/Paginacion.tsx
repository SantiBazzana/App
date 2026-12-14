import Link from "next/link";
import { textos } from "@/i18n/es-AR";
import { conVariables } from "@/lib/plataforma/formato";
import { POR_PAGINA } from "@/lib/plataforma/servicio";

const t = textos.plataforma.catalogo;

/** Pie de una tabla del catálogo: cuántos se ven, la nota y los enlaces de página. Conserva los filtros de la URL. */
export function PieTabla({
  base,
  filtros,
  pagina,
  total,
  cantidad,
  nota,
}: {
  base: string;
  filtros: Readonly<Record<string, string>>;
  pagina: number;
  total: number;
  cantidad: number;
  nota: string;
}) {
  const url = (p: number) => {
    const q = new URLSearchParams(filtros);
    if (p > 1) q.set("pagina", String(p));
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  const hayMas = pagina * POR_PAGINA < total;
  return (
    <div className="pie-tabla">
      <span>{conVariables(t.de, { n: cantidad, total: total.toLocaleString("es-AR") })}</span>
      <span>{nota}</span>
      <span className="grupo-botones">
        {pagina > 1 ? (
          <Link className="btn btn-secundario btn-chico" href={url(pagina - 1)}>
            {t.anterior}
          </Link>
        ) : null}
        {hayMas ? (
          <Link className="btn btn-secundario btn-chico" href={url(pagina + 1)}>
            {t.siguiente}
          </Link>
        ) : null}
      </span>
    </div>
  );
}
