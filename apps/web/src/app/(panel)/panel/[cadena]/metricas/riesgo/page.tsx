import { RIESGO_POR_PAGINA, TRAMOS_RIESGO, type SocioEnRiesgo } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { EstadoVacio } from "@/componentes/panel/Base";
import { Filtros } from "@/componentes/panel/Filtros";
import { Icono } from "@/componentes/panel/Icono";
import { Cabecera, Pestanas } from "@/componentes/panel/Partes";
import { DialogoUmbral } from "@/componentes/panel/UmbralRiesgo";
import { textos } from "@/i18n/es-AR";
import { numero } from "@/lib/panel/desafios-formato";
import { sociosEnRiesgo, umbralDe } from "@/lib/panel/metricas";
import { fechaCorta, MAXIMO_EN_LISTA, urlDeMetricas, urlDeRiesgo } from "@/lib/panel/metricas-formato";
import { prepararMetricas } from "@/lib/panel/metricas-pagina";
import { iniciales } from "@/lib/panel/seguimiento";

const t = textos.panel.metricas;

/** C-43: Avisos con el segmento ya elegido: la misma sede y "solo los que están en riesgo". */
const urlDeAviso = (slug: string, sedeId: string | null) =>
  `/panel/${slug}/avisos?segmento=riesgo${sedeId ? `&sede=${sedeId}` : ""}`;

const nombreDe = (s: SocioEnRiesgo) => [s.nombre, s.apellido].filter(Boolean).join(" ") || s.email;

function Lista({ filas }: { filas: SocioEnRiesgo[] }) {
  return (
    <table className="met-tabla met-lista">
      <caption className="solo-lector">{t.enRiesgo}</caption>
      <thead>
        <tr>
          <th scope="col">{t.columnas.socio}</th>
          <th scope="col" className="met-opcional">
            {t.columnas.sedes}
          </th>
          <th scope="col" className="met-opcional">
            {t.columnas.alta}
          </th>
          <th scope="col">{t.columnas.ultimo}</th>
          <th scope="col" className="der">
            {t.columnas.dias}
          </th>
        </tr>
      </thead>
      <tbody>
        {filas.map((s) => {
          const sedes = s.sedes.map((x) => x.nombre).join(", ");
          return (
            <tr key={s.membresia_id}>
              <td>
                <span className="met-quien">
                  <span className="met-avatar met-opcional" aria-hidden="true">
                    {iniciales(nombreDe(s))}
                  </span>
                  <span>
                    <b>{nombreDe(s)}</b>
                    <small>{s.email}</small>
                    <small className="met-solo-movil">{sedes}</small>
                  </span>
                </span>
              </td>
              <td className="met-opcional">{sedes}</td>
              <td className="met-opcional num">{fechaCorta(s.alta)}</td>
              <td className="num">{s.ultimo_entrenamiento ? fechaCorta(s.ultimo_entrenamiento) : t.sinEntrenamientos}</td>
              <td className="der num">
                <b>{numero(s.dias_sin_entrenar)}</b>
                {s.ultimo_entrenamiento ? null : <small>{t.desdeElAlta}</small>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Socios en riesgo (mockups 4 a 8). Se ve la fecha del último entrenamiento y nada más. */
async function Riesgo({ params, searchParams }: PageProps<"/panel/[cadena]/metricas/riesgo">) {
  const { cadena: slug } = await params;
  const p = await prepararMetricas(slug, await searchParams);
  const f = p.filtros;
  const [umbral, lista, total] = await Promise.all([
    umbralDe(p.supabase, p.ctx.cadena.id),
    sociosEnRiesgo(p.supabase, p.ctx.cadena.id, f),
    // El número de la pestaña: toda la lista del alcance, sin filtros.
    sociosEnRiesgo(p.supabase, p.ctx.cadena.id, { sedeId: null, tramo: null, hasta: 1 }).then((r) => r.total),
  ]);
  const conFiltros = f.tramo !== null || p.elegida !== null;

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={t.bajadaRiesgo(p.nombreDeSede)}>
        <div className="met-umbral">
          <span className="muted sm">
            {t.enRiesgoDesde} <b>{t.umbralDias(umbral)}</b> {t.oMas}
          </span>
          {p.esJefe ? <DialogoUmbral slug={slug} dias={umbral} /> : null}
        </div>
        {total > 0 ? (
          <Link className="btn btn-secundario" href={urlDeAviso(slug, (p.elegida ?? p.unica)?.id ?? null)} data-testid="mandar-aviso">
            <Icono nombre="avisos" />
            {t.mandarAviso}
          </Link>
        ) : null}
      </Cabecera>
      <Pestanas
        etiqueta={t.titulo}
        actual="riesgo"
        items={[
          { id: "uso", texto: t.pestanaUso, href: urlDeMetricas(slug, f.sedeId) },
          { id: "riesgo", texto: t.pestanaRiesgo(total), href: urlDeRiesgo(slug) },
        ]}
      />
      {total === 0 ? (
        <EstadoVacio icono="metricas" titulo={t.nadieTitulo} texto={t.nadieTexto(umbral)} />
      ) : (
        <>
          <div className="nota nota-info met-aviso">
            <Icono nombre="info" />
            <div>{t.aviso}</div>
          </div>
          <Filtros
            accion={urlDeRiesgo(slug)}
            selectores={[
              ...(p.selector ? [p.selector] : []),
              {
                nombre: "tramo",
                etiqueta: t.filtroTiempo,
                valor: f.tramo ?? "",
                opciones: [{ valor: "", texto: t.cualquierTiempo }, ...TRAMOS_RIESGO.map((x) => ({ valor: x, texto: t.tramos[x] }))],
              },
            ]}
          />
          {lista.filas.length === 0 ? (
            <EstadoVacio
                icono="lupa"
                titulo={t.sinResultadosTitulo}
                texto={t.sinResultadosTexto(p.elegida?.nombre ?? null, f.tramo ? t.tramosEnFrase[f.tramo] : null)}
                accion={
                  conFiltros ? (
                    <Link className="btn btn-secundario" href={urlDeRiesgo(slug)}>
                      {t.quitarFiltros}
                    </Link>
                  ) : null
                }
              />
          ) : (
            <div className="caja met-caja-lista">
              <Lista filas={lista.filas} />
              <div className="pie-tabla">
                <span className="num">{t.rango(lista.filas.length, lista.total)}</span>
                {lista.filas.length < lista.total && f.hasta < MAXIMO_EN_LISTA ? (
                  <Link className="btn btn-secundario btn-chico" href={urlDeRiesgo(slug, { ...f, hasta: f.hasta + RIESGO_POR_PAGINA })} scroll={false}>
                    {t.verMas}
                  </Link>
                ) : null}
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
}

export default function PaginaRiesgo(props: PageProps<"/panel/[cadena]/metricas/riesgo">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Riesgo {...props} />
    </Suspense>
  );
}
