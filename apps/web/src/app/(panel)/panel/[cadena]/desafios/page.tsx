import type { DesafioDelPanel } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { EstadoVacio, Tabla } from "@/componentes/panel/Base";
import { rutaDeDesafios } from "@/componentes/panel/Desafios";
import { Icono } from "@/componentes/panel/Icono";
import { Cabecera, Pestanas } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { listarDesafios } from "@/lib/panel/desafios";
import { cuando, GRUPOS, grupoDe, numero, rangoDeFechas, resumenDeObjetivo, type Grupo } from "@/lib/panel/desafios-formato";
import { exigirSeccion } from "@/lib/panel/guardas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.desafios;

/** Desafíos de la cadena (mockups 1 y 2), agrupados en En curso, Próximos y Terminados. */
async function Desafios({ params, searchParams }: PageProps<"/panel/[cadena]/desafios">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "desafios");
  const { hoy, desafios } = await listarDesafios(await clienteServidor(), ctx.cadena.id);
  const porGrupo = (g: Grupo) => desafios.filter((d) => grupoDe(d.estado) === g);
  const pedido = (await searchParams).grupo;
  const grupo = GRUPOS.find((g) => g === pedido) ?? GRUPOS.find((g) => porGrupo(g).length > 0) ?? "en_curso";
  const filas = porGrupo(grupo);

  const nuevo = (
    <Link className="btn btn-primario" href={`${rutaDeDesafios(slug)}/nuevo`}>
      <Icono nombre="mas" />
      {t.nuevo}
    </Link>
  );

  if (desafios.length === 0) {
    return (
      <>
        <Cabecera titulo={t.titulo} bajada={t.bajada} />
        <EstadoVacio icono="desafios" titulo={t.vacioTitulo} texto={t.vacioTexto} accion={nuevo} />
      </>
    );
  }

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={t.bajada}>
        {nuevo}
      </Cabecera>
      <Pestanas
        etiqueta={t.titulo}
        actual={grupo}
        items={GRUPOS.map((g) => ({ id: g, texto: t.grupos[g], href: `${rutaDeDesafios(slug)}?grupo=${g}`, cuenta: porGrupo(g).length }))}
      />
      {filas.length === 0 ? (
        <EstadoVacio icono="desafios" titulo={t.grupoVacio[grupo]} texto={t.grupoVacioTexto} />
      ) : (
        <div className="caja caja-tabla tabla-desafios">
          <Tabla<DesafioDelPanel>
            titulo={t.grupos[grupo]}
            filas={filas}
            clave={(d) => d.id}
            columnas={[
              {
                clave: "desafio",
                titulo: t.columnas.desafio,
                celda: (d) => (
                  <span className="tit-desafio">
                    <Link href={`${rutaDeDesafios(slug)}/${d.id}`}>
                      <b>{d.titulo}</b>
                    </Link>
                    <small>{[resumenDeObjetivo(d), cuando(d, hoy)].filter(Boolean).join(" · ")}</small>
                  </span>
                ),
              },
              { clave: "fechas", titulo: t.columnas.fechas, celda: (d) => <span className="num">{rangoDeFechas(d.inicio, d.fin)}</span> },
              { clave: "participan", titulo: t.columnas.participan, celda: (d) => <span className="num">{numero(d.participantes)}</span> },
              { clave: "cumplieron", titulo: t.columnas.cumplieron, celda: (d) => <span className="num">{numero(d.cumplieron)}</span> },
              { clave: "ranking", titulo: t.columnas.ranking, celda: (d) => (d.rankingVisible ? t.conAlias : t.sinRanking) },
            ]}
          />
        </div>
      )}
    </>
  );
}

export default function PaginaDesafios(props: PageProps<"/panel/[cadena]/desafios">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Desafios {...props} />
    </Suspense>
  );
}
