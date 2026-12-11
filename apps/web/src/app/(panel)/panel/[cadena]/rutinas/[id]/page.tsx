import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icono } from "@/componentes/panel/Icono";
import { DialogoBorrar, DialogoDuplicar, InsigniaDeTipo, ListaDeEjercicios, pestanaDeTipo, rutaDeRutinas, urlDePestana } from "@/componentes/panel/Rutinas";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { accionesDeRutina, listarRutinas, obtenerRutina, unidadDePeso } from "@/lib/panel/rutinas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.rutinas;
const td = t.detalle;

/** Detalle de una rutina (mockup 3): sus ejercicios y las acciones que permite el rol (D5). */
async function Detalle({ params }: PageProps<"/panel/[cadena]/rutinas/[id]">) {
  const { cadena: slug, id } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "rutinas");
  const supabase = await clienteServidor();
  const uid = ctx.persona.id;
  const [rutina, listado, unidad] = await Promise.all([
    obtenerRutina(supabase, ctx.cadena.id, id, uid),
    listarRutinas(supabase, ctx.cadena.id),
    unidadDePeso(supabase, ctx.cadena.id, uid),
  ]);
  if (!rutina) notFound();
  const fila = listado.find((r) => r.id === rutina.id);
  const asignadas = fila?.asignadas ?? 0;
  const acciones = accionesDeRutina(rutina, ctx.roles, uid);
  const pestana = pestanaDeTipo(rutina.tipo, rutina.usuarioId === uid);
  const href = `${rutaDeRutinas(slug)}/${rutina.id}`;

  const aviso = acciones.editar
    ? null
    : rutina.tipo === "plantilla_gimnasio"
      ? td.avisoSoloLectura
      : rutina.tipo === "general"
        ? td.avisoGeneral
        : rutina.tipo === "plantilla_entrenador"
          ? td.avisoOtroEntrenador(fila?.autor ?? textos.panel.rutinas.tipos.plantilla_entrenador)
          : null;

  return (
    <>
      <nav className="migas" aria-label={td.migaRutinas}>
        <Link href={rutaDeRutinas(slug)}>{td.migaRutinas}</Link>
        <span aria-hidden="true">/</span>
        <Link href={urlDePestana(slug, pestana)}>{t.pestanas[pestana]}</Link>
      </nav>
      <div className="cab">
        <div>
          <div className="titulo-insignia">
            <h1>{rutina.nombre}</h1>
            <InsigniaDeTipo tipo={rutina.tipo} />
          </div>
          {rutina.notas ? <p className="muted">{rutina.notas}</p> : null}
          {rutina.origenNombre ? <p className="xs muted">{t.deOrigen(rutina.origenNombre)}</p> : null}
        </div>
        <div className="cab-acciones">
          {acciones.borrar ? <DialogoBorrar slug={slug} r={{ ...rutina, asignadas }} volverALista grande /> : null}
          {acciones.duplicar ? <DialogoDuplicar slug={slug} r={rutina} roles={ctx.roles} /> : null}
          {acciones.editar ? (
            <Link className="btn btn-secundario" href={`${href}/editar`}>
              <Icono nombre="lapiz" />
              {t.acciones.editar}
            </Link>
          ) : null}
          {acciones.asignar ? (
            <Link className="btn btn-primario" href={`${href}/asignar`}>
              <Icono nombre="asignar" />
              {t.acciones.asignar}
            </Link>
          ) : null}
        </div>
      </div>
      {aviso ? (
        <div className="nota nota-info nota-bloque">
          <Icono nombre="candado" />
          <div>{aviso}</div>
        </div>
      ) : null}
      <ListaDeEjercicios rutina={rutina} unidad={unidad} />
    </>
  );
}

export default function PaginaDetalle(props: PageProps<"/panel/[cadena]/rutinas/[id]">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Detalle {...props} />
    </Suspense>
  );
}
