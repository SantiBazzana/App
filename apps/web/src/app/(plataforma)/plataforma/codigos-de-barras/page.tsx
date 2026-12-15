import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { obtener } from "@/lib/plataforma/paginas";
import { codigosPendientes, metricasDeCodigoBarras } from "@/lib/plataforma/servicio";

const t = textos.plataforma.codigosDeBarras;
const ORIGENES = ["propio", "base", "open_food_facts"] as const;
const RESULTADOS = ["completo", "incompleto", "no_encontrado"] as const;
const entero = (n: number) => n.toLocaleString("es-AR");
const numero = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

/**
 * Códigos de barras (C-45, design D8 y D9, mockup 10): cuánto se escanea y con qué resultado en los
 * últimos 30 días (sin datos de socios ni de cadenas), y los códigos que cargaron 3 socios o más
 * y la base global todavía no tiene, para crearlos como alimento global.
 */
async function PaginaCodigos() {
  const ctx = await contextoDelPedido();
  const [metricas, pendientes] = await Promise.all([metricasDeCodigoBarras(ctx), codigosPendientes(ctx)]).then(
    ([a, b]) => [obtener(a), obtener(b)] as const,
  );
  const cantidad = (origen: string, resultado: string) =>
    metricas.filter((m) => m.origen === origen && m.resultado === resultado).reduce((n, m) => n + m.cantidad, 0);
  const porResultado = (resultado: string) => ORIGENES.reduce((n, o) => n + cantidad(o, resultado), 0);
  const total = RESULTADOS.reduce((n, r) => n + porResultado(r), 0);
  const parte = (resultado: string) => (total === 0 ? 0 : Math.round((porResultado(resultado) * 100) / total));
  const col = t.columnasOrigen;
  const cp = t.columnasPendientes;

  return (
    <>
      <div className="cab">
        <div>
          <h1>{t.titulo}</h1>
          <p className="muted">{t.texto}</p>
        </div>
      </div>
      <div className="kpis kpis-4">
        <div className="kpi">
          <b>{entero(total)}</b>
          <span>{t.escaneos}</span>
        </div>
        {RESULTADOS.map((r) => (
          <div className="kpi" key={r}>
            <b>{parte(r)} %</b>
            <span>{t.kpi[r]}</span>
          </div>
        ))}
      </div>
      <div className="caja caja-tabla">
        <div className="caja-cab arriba">
          <h2>{t.porOrigen}</h2>
        </div>
        {total === 0 ? (
          <p className="muted nota-tabla">{t.sinDatos}</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>{col.origen}</th>
                <th className="der">{col.completo}</th>
                <th className="der">{col.incompleto}</th>
                <th className="der">{col.no_encontrado}</th>
              </tr>
            </thead>
            <tbody>
              {ORIGENES.map((o) => (
                <tr key={o}>
                  <td className="principal">{t.origenes[o]}</td>
                  {RESULTADOS.map((r) => {
                    // Un alimento propio o de la base solo puede estar completo: lo demás no existe en ese origen.
                    const n = cantidad(o, r);
                    return (
                      <td className="der num" key={r} data-l={col[r]}>
                        {n === 0 && o !== "open_food_facts" && r !== "completo" ? "—" : entero(n)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <div className="caja caja-tabla">
        <div className="caja-cab arriba">
          <div>
            <h2>{t.pendientesTitulo}</h2>
            <p className="xs muted">{t.pendientesTexto}</p>
          </div>
        </div>
        {pendientes.length === 0 ? (
          <p className="muted nota-tabla">{t.sinPendientes}</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>{cp.codigo}</th>
                <th>{cp.nombre}</th>
                <th className="der">{cp.kcal}</th>
                <th className="der">{cp.proteinas}</th>
                <th className="der">{cp.carbohidratos}</th>
                <th className="der">{cp.grasas}</th>
                <th className="der">{cp.socios}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pendientes.map((p) => (
                <tr key={p.codigo}>
                  <td className="num" data-l={cp.codigo}>
                    {p.codigo}
                  </td>
                  <td className="principal">
                    <b>{p.nombre}</b>
                    {p.marca ? <div className="xs muted">{p.marca}</div> : null}
                  </td>
                  <td className="der num" data-l={cp.kcal}>
                    {numero(p.kcal)}
                  </td>
                  <td className="der num" data-l={cp.proteinas}>
                    {numero(p.proteinas)}
                  </td>
                  <td className="der num" data-l={cp.carbohidratos}>
                    {numero(p.carbohidratos)}
                  </td>
                  <td className="der num" data-l={cp.grasas}>
                    {numero(p.grasas)}
                  </td>
                  <td className="der num" data-l={cp.socios}>
                    {entero(p.socios)}
                  </td>
                  <td className="acciones">
                    <Link
                      className="btn btn-secundario btn-chico"
                      href={{
                        pathname: "/plataforma/alimentos/nuevo",
                        query: {
                          codigo: p.codigo,
                          nombre: p.nombre,
                          marca: p.marca ?? "",
                          kcal: String(p.kcal),
                          proteinas: String(p.proteinas),
                          carbohidratos: String(p.carbohidratos),
                          grasas: String(p.grasas),
                          socios: String(p.socios),
                        },
                      }}
                    >
                      {t.crearGlobal}
                    </Link>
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
      <PaginaCodigos />
    </Suspense>
  );
}
