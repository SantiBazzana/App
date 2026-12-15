import { etiquetas, FUENTES_ALIMENTO } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { borrarAlimentoGlobalAccion } from "@/app/(plataforma)/plataforma/acciones";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { BotonEnviar, FormularioAccion } from "@/componentes/plataforma/FormularioAccion";
import { PieTabla } from "@/componentes/plataforma/Paginacion";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { conVariables } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { listarAlimentosGlobales } from "@/lib/plataforma/servicio";

const t = textos.plataforma.alimentos;
const c = textos.plataforma.catalogo;

const unico = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const esFuente = (v: string) => (FUENTES_ALIMENTO as readonly string[]).includes(v);
const numero = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 1 });

/** Alimentos globales (C-44, mockup 8): búsqueda, filtros por fuente y verificación, y los borrados a pedido. */
async function PaginaAlimentos({ searchParams }: PageProps<"/plataforma/alimentos">) {
  const q = await searchParams;
  const busqueda = unico(q.q);
  const fuente = esFuente(unico(q.fuente)) ? unico(q.fuente) : "";
  const ver = unico(q.verificado);
  const verificado = ver === "si" ? true : ver === "no" ? false : undefined;
  const conBorrados = unico(q.borrados) === "1";
  const pagina = Math.max(1, Number(unico(q.pagina)) || 1);
  const { filas, total } = obtener(
    await listarAlimentosGlobales(await contextoDelPedido(), { busqueda, fuente, verificado, conBorrados, pagina }),
  );
  const filtros = {
    ...(busqueda ? { q: busqueda } : {}),
    ...(fuente ? { fuente } : {}),
    ...(ver === "si" || ver === "no" ? { verificado: ver } : {}),
    ...(conBorrados ? { borrados: "1" } : {}),
  };
  const col = t.columnas;

  return (
    <>
      <div className="cab">
        <div>
          <h1>{t.titulo}</h1>
          <p className="muted">{conVariables(t.resumen, { total: total.toLocaleString("es-AR") })}</p>
        </div>
        <Link className="btn btn-primario" href="/plataforma/alimentos/nuevo">
          {t.nuevo}
        </Link>
      </div>
      <form className="barra-filtros" action="/plataforma/alimentos">
        <input className="control" type="search" name="q" defaultValue={busqueda} placeholder={t.buscar} aria-label={t.buscar} />
        <select className="control" name="fuente" defaultValue={fuente} aria-label={col.fuente}>
          <option value="">{t.todasFuentes}</option>
          {FUENTES_ALIMENTO.map((f) => (
            <option key={f} value={f}>
              {etiquetas.fuenteAlimento[f]}
            </option>
          ))}
        </select>
        <select className="control" name="verificado" defaultValue={ver} aria-label={t.verificadoTitulo}>
          <option value="">{t.verificacion.todos}</option>
          <option value="si">{t.verificacion.si}</option>
          <option value="no">{t.verificacion.no}</option>
        </select>
        <label className="filtro-check">
          <input type="checkbox" name="borrados" value="1" defaultChecked={conBorrados} />
          {c.mostrarBorrados}
        </label>
        <button className="btn btn-secundario" type="submit">
          {c.buscar}
        </button>
      </form>
      <div className="caja caja-tabla">
        {filas.length === 0 ? (
          <p className="muted nota-tabla">{c.sinResultados}</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>{col.alimento}</th>
                <th className="der">{col.kcal}</th>
                <th className="der">{col.proteinas}</th>
                <th className="der">{col.carbohidratos}</th>
                <th className="der">{col.grasas}</th>
                <th>{col.fuente}</th>
                <th>{col.estado}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filas.map((a) => (
                <tr key={a.id} className={a.borrado_en ? "borrado" : undefined}>
                  <td className="principal">
                    <b>{a.nombre}</b>
                    <div className="xs muted">{a.marca ? `${a.marca} · ${t.por100}` : t.por100}</div>
                    {a.codigo_barras ? <div className="xs muted num">{a.codigo_barras}</div> : null}
                  </td>
                  <td className="der num" data-l={col.kcal}>
                    {numero(a.kcal_100g)}
                  </td>
                  <td className="der num" data-l={col.proteinas}>
                    {numero(a.proteinas_100g)}
                  </td>
                  <td className="der num" data-l={col.carbohidratos}>
                    {numero(a.carbohidratos_100g)}
                  </td>
                  <td className="der num" data-l={col.grasas}>
                    {numero(a.grasas_100g)}
                  </td>
                  <td data-l={col.fuente}>{etiquetas.fuenteAlimento[a.fuente]}</td>
                  <td>
                    {a.borrado_en ? (
                      <span className="insignia i-error">{c.borrado}</span>
                    ) : (
                      <span className={`insignia ${a.verificado ? "i-ok" : "i-aviso"}`}>{a.verificado ? t.verificado : t.sinVerificar}</span>
                    )}
                  </td>
                  <td className="acciones">
                    {a.borrado_en ? null : (
                      <>
                        <Link className="btn btn-secundario btn-chico" href={`/plataforma/alimentos/${a.id}`}>
                          {c.editar}
                        </Link>{" "}
                        <FormularioAccion
                          className="en-linea"
                          accion={borrarAlimentoGlobalAccion}
                          ocultos={{ id: a.id }}
                          confirmar={conVariables(c.confirmarBorrar, { nombre: a.nombre })}
                        >
                          <BotonEnviar className="btn btn-secundario btn-chico">{c.borrar}</BotonEnviar>
                        </FormularioAccion>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <PieTabla base="/plataforma/alimentos" filtros={filtros} pagina={pagina} total={total} cantidad={filas.length} nota={t.pie} />
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/alimentos">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaAlimentos {...props} />
    </Suspense>
  );
}
