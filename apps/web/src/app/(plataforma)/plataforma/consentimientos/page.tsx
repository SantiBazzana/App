import { etiquetas } from "@app/shared";
import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { fechaHora } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { consentimientosDe, listarCadenas, resumenDeConsentimientos } from "@/lib/plataforma/servicio";

const t = textos.plataforma.consentimientos;
const unico = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

/** Auditoría de consentimientos (C-44, mockup 10): totales, detalle por cadena y búsqueda por email. Solo lectura. */
async function PaginaConsentimientos({ searchParams }: PageProps<"/plataforma/consentimientos">) {
  const q = await searchParams;
  const email = unico(q.email).trim();
  const ctx = await contextoDelPedido();
  const [filas, cadenas] = await Promise.all([resumenDeConsentimientos(ctx, null), listarCadenas(ctx)]).then(
    ([a, b]) => [obtener(a), obtener(b)] as const,
  );
  const elegida = cadenas.some((c) => c.id === unico(q.cadena)) ? unico(q.cadena) : (cadenas[0]?.id ?? "");
  const deLaCadena = filas.filter((f) => f.gimnasio_id === elegida);
  const suma = (tipo: string) => filas.filter((f) => f.tipo === tipo).reduce((n, f) => n + f.vigentes, 0);
  const retirados = filas.reduce((n, f) => n + f.retirados, 0);
  const persona = email ? await consentimientosDe(ctx, email) : null;
  const col = t.columnas;
  const cp = t.columnasPersona;

  return (
    <>
      <div className="cab">
        <div>
          <h1>{t.titulo}</h1>
          <p className="muted">{t.texto}</p>
        </div>
      </div>
      <h2 className="abajo">{t.todas}</h2>
      <div className="kpis kpis-4">
        <div className="kpi">
          <b>{suma("terminos").toLocaleString("es-AR")}</b>
          <span>{t.kpi.terminos}</span>
        </div>
        <div className="kpi">
          <b>{suma("registro_nutricional").toLocaleString("es-AR")}</b>
          <span>{t.kpi.registro_nutricional}</span>
        </div>
        <div className="kpi">
          <b>{suma("fotos_ia").toLocaleString("es-AR")}</b>
          <span>{t.kpi.fotos_ia}</span>
        </div>
        <div className="kpi">
          <b>{retirados.toLocaleString("es-AR")}</b>
          <span>{t.kpi.retirados}</span>
        </div>
      </div>
      <div className="caja caja-tabla">
        <form className="caja-cab arriba" action="/plataforma/consentimientos">
          <h2>{t.porCadena}</h2>
          <span className="grupo-botones filtro">
            <select className="control control-filtro" name="cadena" defaultValue={elegida} aria-label={t.cadena}>
              {cadenas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            <button className="btn btn-secundario" type="submit">
              {t.ver}
            </button>
          </span>
        </form>
        {deLaCadena.length === 0 ? (
          <p className="muted nota-tabla">{t.vacio}</p>
        ) : (
          <table className="tabla">
            <thead>
              <tr>
                <th>{col.consentimiento}</th>
                <th>{col.version}</th>
                <th className="der">{col.vigentes}</th>
                <th className="der">{col.retirados}</th>
              </tr>
            </thead>
            <tbody>
              {deLaCadena.map((f) => (
                <tr key={`${f.tipo}-${f.version_texto}`}>
                  <td className="principal">{etiquetas.tipoConsentimiento[f.tipo]}</td>
                  <td data-l={col.version}>{f.version_texto}</td>
                  <td className="der num" data-l={col.vigentes}>
                    {f.vigentes.toLocaleString("es-AR")}
                  </td>
                  <td className="der num" data-l={col.retirados}>
                    {f.retirados.toLocaleString("es-AR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <section className="caja" aria-labelledby="c-buscar">
        <div className="caja-cab">
          <h2 id="c-buscar">{t.buscarPersona}</h2>
          <span className="xs muted">{t.emailExacto}</span>
        </div>
        <form className="busqueda" action="/plataforma/consentimientos">
          <input type="hidden" name="cadena" value={elegida} />
          <div className="campo-p">
            <label htmlFor="c-email">{t.email}</label>
            <input className="control" id="c-email" name="email" type="email" defaultValue={email} autoComplete="off" required />
          </div>
          <button className="btn btn-primario" type="submit">
            {t.buscarBoton}
          </button>
        </form>
        <div className="nota nota-info arriba">
          <div>
            <b>{t.queda}</b>
            {t.quedaTexto}
          </div>
        </div>
        {persona && !persona.ok ? (
          <div className="nota nota-error arriba" role="alert">
            {textos.plataforma.errores.DATOS_INVALIDOS}
          </div>
        ) : null}
        {persona?.ok ? (
          persona.valor.length === 0 ? (
            <p className="muted arriba">{t.sinResultados}</p>
          ) : (
            <div className="arriba" style={{ overflowX: "auto" }}>
              <table className="tabla consent-tabla">
                <thead>
                  <tr>
                    <th>{cp.cadena}</th>
                    <th>{cp.consentimiento}</th>
                    <th>{cp.version}</th>
                    <th>{cp.otorgado}</th>
                    <th>{cp.retirado}</th>
                    <th>{cp.ip}</th>
                    <th>{cp.navegador}</th>
                  </tr>
                </thead>
                <tbody>
                  {persona.valor.map((f) => (
                    <tr key={`${f.cadena}-${f.tipo}-${f.otorgado_en}`}>
                      <td className="principal">{f.cadena}</td>
                      <td data-l={cp.consentimiento}>{etiquetas.tipoConsentimiento[f.tipo]}</td>
                      <td data-l={cp.version}>{f.version_texto}</td>
                      <td data-l={cp.otorgado}>{fechaHora(f.otorgado_en)}</td>
                      <td data-l={cp.retirado}>{f.retirado_en ? fechaHora(f.retirado_en) : "—"}</td>
                      <td className="mono" data-l={cp.ip}>
                        {f.ip ?? "—"}
                      </td>
                      <td data-l={cp.navegador}>{f.user_agent ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : null}
      </section>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/consentimientos">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaConsentimientos {...props} />
    </Suspense>
  );
}
