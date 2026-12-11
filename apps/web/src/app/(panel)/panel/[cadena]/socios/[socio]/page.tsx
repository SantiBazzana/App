import { Suspense } from "react";
import { Pestanas } from "@/componentes/panel/Partes";
import { Actividad, EstadoTarjeta, FichaCabecera, Migas, NoComparte, Progreso, rutaDeFicha, type Metrica } from "@/componentes/panel/Seguimiento";
import { textos } from "@/i18n/es-AR";
import { haceCuanto } from "@/lib/panel/formato-seguimiento";
import { exigirSeccion } from "@/lib/panel/guardas";
import { entrenamientosDeLaFicha, fichaDelSocio, leerCursor, leerPeriodo, PERIODOS, progresoEnLaFicha } from "@/lib/panel/seguimiento";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.seguimiento;
const DIA_MS = 86_400_000;

type Parametros = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Ficha del socio para su entrenador (C-40, mockups 2, 3, 7 y 8). */
async function Ficha({ params, searchParams }: { params: Promise<{ cadena: string; socio: string }>; searchParams: Promise<Parametros> }) {
  const { cadena: slug, socio } = await params;
  const q = await searchParams;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "socios");
  // Solo quien tiene rol de entrenador en la cadena (la base lo vuelve a exigir en cada lectura).
  if (!ctx.roles.includes("entrenador")) return <NoComparte slug={slug} />;
  const supabase = await clienteServidor();
  const ahora = new Date();
  const ficha = await fichaDelSocio(supabase, ctx.cadena.id, socio, ahora);
  if (!ficha) return <NoComparte slug={slug} />;

  const pestana = uno(q.pestana) === "progreso" ? "progreso" : "actividad";
  const base = rutaDeFicha(slug, ficha.usuarioId);
  const ultimo = ficha.ultimoEntrenamiento ? haceCuanto(ficha.ultimoEntrenamiento, ahora, ficha.zonaHoraria).toLocaleLowerCase("es") : null;

  let contenido;
  if (ficha.resumen.totalVisibles === 0) {
    contenido = <EstadoTarjeta icono="ojoNo" acento titulo={t.vacioTitulo(ficha.nombreCorto)} texto={t.vacioTexto(ficha.nombreCorto)} />;
  } else if (pestana === "progreso") {
    const periodo = leerPeriodo(uno(q.periodo));
    const metrica: Metrica = uno(q.metrica) === "peso" ? "peso" : "unoRm";
    const desde = new Date(ahora.getTime() - PERIODOS[periodo] * DIA_MS);
    const p = await progresoEnLaFicha(supabase, ctx.cadena.id, ficha.usuarioId, uno(q.ejercicio) ?? null, desde);
    contenido = <Progreso slug={slug} ficha={ficha} {...p} periodo={periodo} metrica={metrica} />;
  } else {
    const cursor = leerCursor(uno(q.antes));
    const pagina = await entrenamientosDeLaFicha(supabase, ctx.cadena.id, ficha.usuarioId, cursor);
    contenido = <Actividad slug={slug} ficha={ficha} filas={pagina.filas} siguiente={pagina.siguiente} primeraPagina={!cursor} />;
  }

  return (
    <>
      <Migas items={[{ texto: t.migaSocios, href: `/panel/${slug}/socios` }, { texto: ficha.nombre }]} />
      <FichaCabecera ficha={ficha} ahoraTexto={ultimo} />
      {ficha.resumen.totalVisibles > 0 ? (
        <Pestanas
          etiqueta={t.pestanasEtiqueta}
          actual={pestana}
          items={[
            { id: "actividad", texto: t.pestanas.actividad, href: base },
            { id: "progreso", texto: t.pestanas.progreso, href: `${base}?pestana=progreso` },
          ]}
        />
      ) : null}
      {contenido}
    </>
  );
}

export default function PaginaFicha({ params, searchParams }: PageProps<"/panel/[cadena]/socios/[socio]">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Ficha params={params} searchParams={searchParams} />
    </Suspense>
  );
}
