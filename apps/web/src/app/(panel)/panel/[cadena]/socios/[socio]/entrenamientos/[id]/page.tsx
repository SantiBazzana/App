import Link from "next/link";
import { Suspense } from "react";
import { Comentarios, type ComentarioParaMostrar } from "@/componentes/panel/Comentarios";
import { Icono } from "@/componentes/panel/Icono";
import { EjerciciosDelEntrenamiento, EstadoTarjeta, Migas, NoComparte, rutaDeFicha } from "@/componentes/panel/Seguimiento";
import { textos } from "@/i18n/es-AR";
import { diaLargo, diaYHora, duracion, kg } from "@/lib/panel/formato-seguimiento";
import { exigirSeccion } from "@/lib/panel/guardas";
import { comentariosDelEntrenamiento, detalleDeEntrenamiento, iniciales, ZONA_POR_DEFECTO } from "@/lib/panel/seguimiento";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { nombreCompleto, sociosDelEntrenador } from "@/lib/panel/socios";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.seguimiento;
const td = t.detalle;

/** Detalle de un entrenamiento visible y sus comentarios (C-40, mockups 4, 5, 6 y 9). */
async function Detalle({ params }: { params: Promise<{ cadena: string; socio: string; id: string }> }) {
  const { cadena: slug, socio, id } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "socios");
  if (!ctx.roles.includes("entrenador")) return <NoComparte slug={slug} />;
  const supabase = await clienteServidor();
  const socios = await sociosDelEntrenador(supabase, ctx.cadena.id, "");
  const elSocio = socios.find((s) => s.usuarioId === socio);
  if (!elSocio) return <NoComparte slug={slug} />;
  const nombreCorto = elSocio.nombre.split(/\s+/)[0] ?? elSocio.nombre;
  const ficha = rutaDeFicha(slug, socio);

  const [detalle, comentarios, zona] = await Promise.all([
    detalleDeEntrenamiento(supabase, id),
    comentariosDelEntrenamiento(supabase, id),
    supabase.from("gimnasio").select("zona_horaria").eq("id", ctx.cadena.id).maybeSingle(),
  ]);
  const zonaHoraria = zona.data?.zona_horaria ?? ZONA_POR_DEFECTO;

  // Ya no disponible: oculto, borrado, de otro socio o de otra cadena (mockup 9).
  if (!detalle || detalle.usuarioId !== socio || detalle.gimnasioId !== ctx.cadena.id) {
    return (
      <>
        <Migas items={[{ texto: t.migaSocios, href: `/panel/${slug}/socios` }, { texto: elSocio.nombre, href: ficha }]} />
        <EstadoTarjeta icono="ojoNo" titulo={t.noDisponibleTitulo} texto={t.noDisponibleTexto}>
          <Link className="btn btn-secundario" href={ficha}>
            <Icono nombre="izq" />
            {t.volverAFicha}
          </Link>
        </EstadoTarjeta>
      </>
    );
  }

  const paraMostrar: ComentarioParaMostrar[] = comentarios.map((c) => {
    const autor = nombreCompleto(c.autorNombre, c.autorApellido, "—");
    return { id: c.id, texto: c.texto, autor, iniciales: iniciales(autor), fecha: diaYHora(c.creadoEn, zonaHoraria), editado: c.editado, esPropio: c.esPropio };
  });

  return (
    <>
      <Migas items={[{ texto: t.migaSocios, href: `/panel/${slug}/socios` }, { texto: elSocio.nombre, href: ficha }, { texto: detalle.titulo }]} />
      <div className="seg-detalle">
        <div>
          <h1>{detalle.titulo}</h1>
          <div className="seg-resumen">
            <span>{diaLargo(detalle.inicio, zonaHoraria)}</span>
            {detalle.duracionS != null ? (
              <span>
                <b className="num">{duracion(detalle.duracionS)}</b>
              </span>
            ) : null}
            <span>
              {td.volumen} <b className="num">{kg(detalle.volumenKg)}</b>
            </span>
            <span>{td.series(detalle.seriesTotal)}</span>
            {detalle.sede ? <span>{td.sede(detalle.sede)}</span> : null}
          </div>
          {detalle.notas ? (
            <div className="seg-nota-socio">
              <small>{td.notaDe(nombreCorto)}</small>
              {detalle.notas}
            </div>
          ) : null}
          <EjerciciosDelEntrenamiento detalle={detalle} />
          <p className="seg-sin-foto">
            <Icono nombre="candado" />
            {td.sinFoto}
          </p>
        </div>
        <Comentarios
          cadena={slug}
          entrenamientoId={detalle.id}
          nombreSocio={nombreCorto}
          comentarios={paraMostrar}
          puedeComentar={detalle.usuarioId !== ctx.persona.id}
        />
      </div>
    </>
  );
}

export default function PaginaDetalle({ params }: PageProps<"/panel/[cadena]/socios/[socio]/entrenamientos/[id]">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Detalle params={params} />
    </Suspense>
  );
}
