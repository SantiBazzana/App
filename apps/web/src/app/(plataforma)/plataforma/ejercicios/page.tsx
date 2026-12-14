import { EQUIPAMIENTOS, etiquetas, MUSCULOS } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { borrarEjercicioGlobalAccion } from "@/app/(plataforma)/plataforma/acciones";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { BotonEnviar, FormularioAccion } from "@/componentes/plataforma/FormularioAccion";
import { PieTabla } from "@/componentes/plataforma/Paginacion";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { conVariables } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { listarEjerciciosGlobales } from "@/lib/plataforma/servicio";

const t = textos.plataforma.ejercicios;
const c = textos.plataforma.catalogo;

const unico = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
const esEquipamiento = (v: string) => (EQUIPAMIENTOS as readonly string[]).includes(v);
const esMusculo = (v: string) => (MUSCULOS as readonly string[]).includes(v);

/** Ejercicios globales (C-44, mockup 6): búsqueda, filtros y los borrados a pedido. */
async function PaginaEjercicios({ searchParams }: PageProps<"/plataforma/ejercicios">) {
  const q = await searchParams;
  const busqueda = unico(q.q);
  const equipamiento = esEquipamiento(unico(q.equipamiento)) ? unico(q.equipamiento) : "";
  const musculo = esMusculo(unico(q.musculo)) ? unico(q.musculo) : "";
  const conBorrados = unico(q.borrados) === "1";
  const pagina = Math.max(1, Number(unico(q.pagina)) || 1);
  const { filas, total } = obtener(
    await listarEjerciciosGlobales(await contextoDelPedido(), { busqueda, equipamiento, musculo, conBorrados, pagina }),
  );
  const filtros = {
    ...(busqueda ? { q: busqueda } : {}),
    ...(equipamiento ? { equipamiento } : {}),
    ...(musculo ? { musculo } : {}),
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
        <Link className="btn btn-primario" href="/plataforma/ejercicios/nuevo">
          {t.nuevo}
        </Link>
      </div>
      <form className="barra-filtros" action="/plataforma/ejercicios">
        <input className="control" type="search" name="q" defaultValue={busqueda} placeholder={t.buscar} aria-label={t.buscar} />
        <select className="control" name="equipamiento" defaultValue={equipamiento} aria-label={t.equipamiento}>
          <option value="">{t.todoEquipamiento}</option>
          {EQUIPAMIENTOS.map((e) => (
            <option key={e} value={e}>
              {etiquetas.equipamiento[e]}
            </option>
          ))}
        </select>
        <select className="control" name="musculo" defaultValue={musculo} aria-label={t.primario}>
          <option value="">{t.todosMusculos}</option>
          {MUSCULOS.map((m) => (
            <option key={m} value={m}>
              {etiquetas.musculo[m]}
            </option>
          ))}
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
                <th>{col.ejercicio}</th>
                <th>{col.equipamiento}</th>
                <th>{col.tipo}</th>
                <th>{col.origen}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filas.map((e) => {
                const secundarios = e.musculos_secundarios.map((m) => etiquetas.musculo[m]);
                return (
                  <tr key={e.id} className={e.borrado_en ? "borrado" : undefined}>
                    <td className="principal">
                      <span className="ej-celda">
                        <span className="marcador" aria-hidden="true">
                          {etiquetas.musculo[e.musculo_primario].charAt(0)}
                        </span>
                        <span>
                          <b>{e.nombre}</b>
                          <div className="xs muted">{[etiquetas.musculo[e.musculo_primario], secundarios.join(", ")].filter(Boolean).join(" · ")}</div>
                        </span>
                      </span>
                    </td>
                    <td data-l={col.equipamiento}>{etiquetas.equipamiento[e.equipamiento]}</td>
                    <td data-l={col.tipo}>{etiquetas.tipoEjercicio[e.tipo]}</td>
                    <td data-l={col.origen}>
                      {e.borrado_en ? (
                        <span className="insignia i-error">{c.borrado}</span>
                      ) : (
                        <span className={`insignia ${e.editado_en_plataforma ? "i-info" : "i-neutra"}`}>
                          {e.editado_en_plataforma ? t.origenEditado : t.origenBase}
                        </span>
                      )}
                    </td>
                    <td className="acciones">
                      {e.borrado_en ? null : (
                        <>
                          <Link className="btn btn-secundario btn-chico" href={`/plataforma/ejercicios/${e.id}`}>
                            {c.editar}
                          </Link>{" "}
                          <FormularioAccion
                            className="en-linea"
                            accion={borrarEjercicioGlobalAccion}
                            ocultos={{ id: e.id }}
                            confirmar={conVariables(c.confirmarBorrar, { nombre: e.nombre })}
                          >
                            <BotonEnviar className="btn btn-secundario btn-chico">{c.borrar}</BotonEnviar>
                          </FormularioAccion>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <PieTabla base="/plataforma/ejercicios" filtros={filtros} pagina={pagina} total={total} cantidad={filas.length} nota={t.pie} />
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/ejercicios">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaEjercicios {...props} />
    </Suspense>
  );
}
