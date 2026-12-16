import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import Link from "next/link";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { borrableDesde } from "@app/shared";
import { conVariables, fechaDiaMes } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { fechasDeBaja, listarCadenas } from "@/lib/plataforma/servicio";
import { InsigniaEstadoCadena } from "@/componentes/plataforma/Cadena";

const t = textos.plataforma.cadenas;

/** Lista de cadenas (mockup 1). */
async function PaginaCadenas({ searchParams }: PageProps<"/plataforma">) {
  const { bajas } = await searchParams;
  const conBajas = bajas === "1";
  const ctx = await contextoDelPedido();
  const todas = obtener(await listarCadenas(ctx));
  const fueraDeServicio = (c: (typeof todas)[number]) => c.estado === "baja" || c.estado === "borrada";
  const deBaja = todas.filter(fueraDeServicio).length;
  const cadenas = conBajas ? todas : todas.filter((c) => !fueraDeServicio(c));
  const fechas = conBajas && deBaja > 0 ? obtener(await fechasDeBaja(ctx)) : null;
  const insignia = (c: (typeof todas)[number]) => {
    const f = fechas?.get(c.id);
    if (c.estado === "baja" && f?.bajaEn) {
      return <span className="insignia i-aviso">{conVariables(t.enBajaHasta, { fecha: fechaDiaMes(borrableDesde(new Date(f.bajaEn))) })}</span>;
    }
    if (c.estado === "borrada" && f?.borradaEn) {
      return <span className="insignia i-neutra">{conVariables(t.borradaEl, { fecha: fechaDiaMes(f.borradaEn) })}</span>;
    }
    return <InsigniaEstadoCadena estado={c.estado} />;
  };
  const activas = cadenas.filter((c) => c.estado === "activo").length;
  const col = t.columnas;
  return (
    <>
      <div className="cab">
        <div>
          <h1>{t.titulo}</h1>
          <p className="muted">{conVariables(t.resumen, { total: cadenas.length, activas })}</p>
        </div>
        <Link className="btn btn-primario" href="/plataforma/cadenas/nueva">
          {t.nueva}
        </Link>
      </div>
      {deBaja > 0 ? (
        <form className="barra-filtros" action="/plataforma">
          <label className="filtro-check">
            <input type="checkbox" name="bajas" value="1" defaultChecked={conBajas} />
            {conVariables(t.mostrarBajas, { n: deBaja })}
          </label>
          <button className="btn btn-secundario btn-chico" type="submit">
            {textos.plataforma.catalogo.filtrar}
          </button>
        </form>
      ) : null}
      <div className="caja caja-tabla">
        {cadenas.length === 0 ? (
          <p className="muted nota-tabla">{t.vacio}</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>{col.cadena}</th>
                <th>{col.ia}</th>
                <th>{col.estado}</th>
                <th className="der">{col.sedes}</th>
                <th className="der">{col.socios}</th>
                <th>{col.jefes}</th>
              </tr>
            </thead>
            <tbody>
              {cadenas.map((c) => (
                <tr key={c.id}>
                  <td className="principal">
                    <Link className="fila-enlace" href={`/plataforma/cadenas/${c.id}`}>
                      {c.nombre}
                    </Link>
                    <div className="xs muted mono">{c.slug}</div>
                  </td>
                  <td data-l={col.ia}>
                    <span className={`insignia ${c.ia_habilitada ? "i-info" : "i-neutra"}`}>{c.ia_habilitada ? t.conIa : t.sinIa}</span>
                  </td>
                  <td>
                    {insignia(c)}
                  </td>
                  <td className="der num" data-l={col.sedes}>
                    {c.estado === "borrada" ? "—" : c.sedes}
                  </td>
                  <td className="der num" data-l={col.socios}>
                    {c.estado === "borrada" ? "—" : c.socios}
                  </td>
                  <td className="sm" data-l={col.jefes}>
                    {c.estado === "borrada" ? "—" : c.jefes.length > 0 ? c.jefes.join(", ") : <span className="insignia i-error">{t.sinJefe}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaCadenas {...props} />
    </Suspense>
  );
}
