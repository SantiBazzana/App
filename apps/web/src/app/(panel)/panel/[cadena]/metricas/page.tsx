import { MIN_SOCIOS_METRICAS } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { EstadoVacio } from "@/componentes/panel/Base";
import { Filtros } from "@/componentes/panel/Filtros";
import { GraficosPorSemana, HorariosPico, NumerosDeUso, Retencion } from "@/componentes/panel/Metricas";
import { Cabecera, Pestanas } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { metricasDelPanel } from "@/lib/panel/metricas";
import { urlDeMetricas, urlDeRiesgo } from "@/lib/panel/metricas-formato";
import { prepararMetricas } from "@/lib/panel/metricas-pagina";

const t = textos.panel.metricas;

/** Uso de la app (mockups 1 a 3): solo agregados. */
async function Uso({ params, searchParams }: PageProps<"/panel/[cadena]/metricas">) {
  const { cadena: slug } = await params;
  const p = await prepararMetricas(slug, await searchParams);
  const m = await metricasDelPanel(p.supabase, p.ctx.cadena.id, p.filtros.sedeId);
  const riesgo = urlDeRiesgo(slug, { sedeId: p.filtros.sedeId });

  const cuantos = () => {
    const sede = p.elegida ?? p.unica;
    if (sede) return t.pocosEn(sede.nombre, m.socios);
    return p.esJefe ? t.pocosEnLaCadena(m.socios) : t.pocosEnTusSedes(m.socios);
  };

  return (
    <>
      <Cabecera titulo={t.titulo} bajada={t.bajadaUso(p.nombreDeSede)}>
        {p.selector ? <Filtros accion={urlDeMetricas(slug, null)} selectores={[p.selector]} /> : null}
      </Cabecera>
      <Pestanas
        etiqueta={t.titulo}
        actual="uso"
        items={[
          { id: "uso", texto: t.pestanaUso, href: urlDeMetricas(slug, p.filtros.sedeId) },
          { id: "riesgo", texto: t.pestanaRiesgo(m.enRiesgo), href: riesgo },
        ]}
      />
      {m.suficientes ? (
        <>
          <NumerosDeUso m={m} hrefRiesgo={riesgo} />
          <GraficosPorSemana semanas={m.semanas} />
          <div className="met-graficos">
            <HorariosPico m={m} />
            <Retencion m={m} />
          </div>
        </>
      ) : (
        <EstadoVacio
            icono="metricas"
            titulo={t.pocosTitulo}
            texto={t.pocosTexto(cuantos())}
            accion={
              m.socios < MIN_SOCIOS_METRICAS ? (
                <Link className="btn btn-secundario" href={`/panel/${slug}/socios`}>
                  {t.invitar}
                </Link>
              ) : null
            }
          />
      )}
    </>
  );
}

export default function PaginaMetricas(props: PageProps<"/panel/[cadena]/metricas">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Uso {...props} />
    </Suspense>
  );
}
