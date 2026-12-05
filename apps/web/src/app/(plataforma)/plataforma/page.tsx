import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import Link from "next/link";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { conVariables } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { listarCadenas } from "@/lib/plataforma/servicio";
import { InsigniaEstadoCadena } from "@/componentes/plataforma/Cadena";

const t = textos.plataforma.cadenas;

/** Lista de cadenas (mockup 1). */
async function PaginaCadenas() {
  const cadenas = obtener(await listarCadenas(await contextoDelPedido()));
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
      <div className="caja caja-tabla">
        {cadenas.length === 0 ? (
          <p className="muted nota-tabla">{t.vacio}</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>{col.cadena}</th>
                <th>{col.plan}</th>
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
                  <td data-l={col.plan}>{c.plan_nombre ?? t.sinPlan}</td>
                  <td>
                    <InsigniaEstadoCadena estado={c.estado} />
                  </td>
                  <td className="der num" data-l={col.sedes}>
                    {c.sedes}
                  </td>
                  <td className="der num" data-l={col.socios}>
                    {c.socios}
                  </td>
                  <td className="sm" data-l={col.jefes}>
                    {c.jefes.length > 0 ? c.jefes.join(", ") : <span className="insignia i-error">{t.sinJefe}</span>}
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
export default function Pagina() {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaCadenas />
    </Suspense>
  );
}
