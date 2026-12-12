import type { DesafioDelPanel, FilaRankingPanel } from "@app/shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EstadoVacio, Tabla } from "@/componentes/panel/Base";
import { DialogoBorrarDesafio, DialogoOcultarAlias, InsigniaDeEstado, rutaDeDesafios } from "@/componentes/panel/Desafios";
import { Icono } from "@/componentes/panel/Icono";
import { textos } from "@/i18n/es-AR";
import { listarDesafios, POR_PAGINA, rankingDelPanel, type RankingDelPanel } from "@/lib/panel/desafios";
import { cuando, diaMes, fechaDeCierre, numero, progresoContraObjetivo, rangoDeFechas, resumenDeObjetivo, unidadDe } from "@/lib/panel/desafios-formato";
import { exigirSeccion } from "@/lib/panel/guardas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.desafios;
const td = t.detalle;
const tr = t.ranking;
const MAXIMO = 1000;

function Numeros({ d }: { d: DesafioDelPanel }) {
  const terminado = d.estado === "terminado";
  const numeros: [string, string][] = [
    [terminado ? td.participaron : td.participan, numero(d.participantes)],
    [td.cumplieron, numero(d.cumplieron)],
    [td.objetivo, unidadDe(d.tipo, d.objetivo)],
    terminado ? [td.mejor, d.mejor ? unidadDe(d.tipo, d.mejor) : "—"] : [td.resultadoFinal, diaMes(fechaDeCierre(d.fin))],
  ];
  return (
    <div className="kpis">
      {numeros.map(([rotulo, valor]) => (
        <div key={rotulo} className="kpi">
          <span>{rotulo}</span>
          <b>{valor}</b>
        </div>
      ))}
    </div>
  );
}

function Ranking({ slug, d, ranking, hasta }: { slug: string; d: DesafioDelPanel; ranking: RankingDelPanel; hasta: number }) {
  const terminado = d.estado === "terminado";
  return (
    <section>
      <h2>{terminado ? tr.tituloFinal : tr.titulo}</h2>
      <p className="privacidad">
        <Icono nombre="candado" />
        {tr.privacidad}
      </p>
      <div className="caja caja-tabla">
        <Tabla<FilaRankingPanel>
          titulo={terminado ? tr.tituloFinal : tr.titulo}
          filas={ranking.filas}
          clave={(f) => f.participacion}
          columnas={[
            { clave: "puesto", titulo: tr.puesto, celda: (f) => <span className="puesto">{f.posicion}</span> },
            { clave: "alias", titulo: tr.alias, celda: (f) => (f.alias ? <b>{f.alias}</b> : <span className="alias-oculto">{tr.oculto}</span>) },
            { clave: "progreso", titulo: tr.progreso[d.tipo], celda: (f) => <span className="num">{numero(f.progreso)}</span> },
            {
              clave: "objetivo",
              titulo: tr.objetivo,
              celda: (f) => {
                const p = progresoContraObjetivo(f.progreso, d.objetivo, terminado);
                return <span className={p.cumplido ? "meta-ok" : "muted num"}>{p.texto}</span>;
              },
            },
            {
              clave: "acciones",
              titulo: textos.panel.comun.acciones,
              acciones: true,
              celda: (f) => (f.alias && !terminado ? <DialogoOcultarAlias slug={slug} fila={{ ...f, alias: f.alias }} /> : null),
            },
          ]}
        />
        <div className="pie-tabla">
          <span className="num">{tr.rango(ranking.filas.length, ranking.total)}</span>
          {ranking.filas.length < ranking.total && hasta < MAXIMO ? (
            <Link className="btn btn-secundario btn-chico" href={`${rutaDeDesafios(slug)}/${d.id}?ver=${hasta + POR_PAGINA}`} scroll={false}>
              {tr.verMas}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Detalle de un desafío (mockups 5, 6 y 7). El panel nunca recibe quién está detrás de un alias. */
async function Detalle({ params, searchParams }: PageProps<"/panel/[cadena]/desafios/[id]">) {
  const { cadena: slug, id } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "desafios");
  const supabase = await clienteServidor();
  const { hoy, desafios } = await listarDesafios(supabase, ctx.cadena.id);
  const d = desafios.find((x) => x.id === id);
  if (!d) notFound();

  const ver = Number((await searchParams).ver);
  const hasta = Number.isInteger(ver) ? Math.min(Math.max(ver, POR_PAGINA), MAXIMO) : POR_PAGINA;
  const ranking = d.rankingVisible ? await rankingDelPanel(supabase, d.id, hasta) : null;
  const terminado = d.estado === "terminado";

  return (
    <>
      <nav className="migas" aria-label={t.titulo}>
        <Link href={rutaDeDesafios(slug)}>{t.titulo}</Link>
        <span aria-hidden="true">/</span>
        <span>{d.titulo}</span>
      </nav>
      <div className="cab">
        <div>
          <InsigniaDeEstado estado={d.estado} />
          <h1>{d.titulo}</h1>
          <p className="muted">{[resumenDeObjetivo(d), rangoDeFechas(d.inicio, d.fin), cuando(d, hoy)].filter(Boolean).join(" · ")}</p>
          <p className="det-desc">{terminado ? t.resultadoFijo(diaMes(fechaDeCierre(d.fin))) : d.descripcion}</p>
        </div>
        <div className="cab-acciones">
          {terminado ? null : (
            <Link className="btn btn-secundario" href={`${rutaDeDesafios(slug)}/${d.id}/editar`}>
              <Icono nombre="lapiz" />
              {td.editar}
            </Link>
          )}
          <DialogoBorrarDesafio slug={slug} d={d} />
        </div>
      </div>
      <Numeros d={d} />
      {!ranking ? (
        <EstadoVacio icono="candado" titulo={td.sinRankingTitulo} texto={td.sinRankingTexto} />
      ) : ranking.filas.length === 0 ? (
        <EstadoVacio icono="desafios" titulo={td.sinParticipantes} texto={td.sinParticipantesTexto} />
      ) : (
        <Ranking slug={slug} d={d} ranking={ranking} hasta={hasta} />
      )}
    </>
  );
}

export default function PaginaDesafio(props: PageProps<"/panel/[cadena]/desafios/[id]">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Detalle {...props} />
    </Suspense>
  );
}
