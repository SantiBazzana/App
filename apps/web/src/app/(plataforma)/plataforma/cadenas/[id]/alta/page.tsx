import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import Link from "next/link";
import { AltaMasiva } from "@/componentes/invitaciones/AltaMasiva";
import { confirmarAltaAccion, revisarAltaAccion } from "@/app/(plataforma)/plataforma/acciones";
import { CabeceraCadena } from "@/componentes/plataforma/Cadena";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { conVariables, fechaCorta } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { leerCadena, listarLotes } from "@/lib/plataforma/servicio";

const t = textos.plataforma.alta;

/** Alta masiva por CSV (mockup 6) y lotes anteriores. */
async function PaginaAltaMasiva({ params }: PageProps<"/plataforma/cadenas/[id]/alta">) {
  const { id } = await params;
  const ctx = await contextoDelPedido();
  const [cadena, lotes] = await Promise.all([leerCadena(ctx, id), listarLotes(ctx, id)]).then(([c, l]) => [obtener(c), obtener(l)] as const);
  const g = cadena.gimnasio;

  return (
    <>
      <CabeceraCadena cadena={cadena} />
      <AltaMasiva
        ocultos={{ gimnasioId: g.id }}
        nombreApp={g.nombre_app ?? g.nombre}
        revisarAccion={revisarAltaAccion}
        confirmarAccion={confirmarAltaAccion}
      />
      <div className="caja">
        <div className="caja-cab">
          <h2>{t.lotes}</h2>
        </div>
        {lotes.length === 0 ? (
          <p className="sm muted">{t.sinLotes}</p>
        ) : (
          <table className="tabla">
            <tbody>
              {lotes.map((l) => {
                const enlace = `/plataforma/cadenas/${id}/lotes/${l.id}`;
                const pct = l.invitadas === 0 ? 0 : Math.round((l.sumadas / l.invitadas) * 100);
                return (
                  <tr key={l.id}>
                    <td className="principal">
                      <Link className="fila-enlace" href={enlace}>
                        {l.nombre_archivo}
                      </Link>
                      <div className="xs muted">{conVariables(t.loteDe, { fecha: fechaCorta(l.creado_en), quien: l.creado_por ?? "—" })}</div>
                    </td>
                    <td className="num" data-l={t.invitadas}>
                      {l.invitadas}
                    </td>
                    <td className="num" data-l={t.sumadas}>
                      {conVariables(t.sumadasPct, { n: l.sumadas, pct })}
                    </td>
                    <td className="der acciones">
                      <Link className="btn btn-secundario btn-chico" href={enlace}>
                        {t.verAvance}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/cadenas/[id]/alta">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaAltaMasiva {...props} />
    </Suspense>
  );
}
