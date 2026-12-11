import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { Suspense } from "react";
import { EditorRutina } from "@/componentes/panel/EditorRutina";
import { pestanaDeTipo, rutaDeRutinas, urlDePestana } from "@/componentes/panel/Rutinas";
import { textos } from "@/i18n/es-AR";
import { filaDesdeEjercicio } from "@/lib/panel/editor-rutina";
import { exigirSeccion } from "@/lib/panel/guardas";
import { accionesDeRutina, listarRutinas, obtenerRutina, tipoEditableSchema, unidadDePeso } from "@/lib/panel/rutinas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";
import { etiquetas } from "@app/shared";

const t = textos.panel.rutinas;

/** Editar una rutina (mockup 4): solo quien puede editarla (D5); avisa si tiene socios asignados (D7). */
async function Editar({ params }: PageProps<"/panel/[cadena]/rutinas/[id]/editar">) {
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
  const tipo = tipoEditableSchema.safeParse(rutina.tipo);
  if (!tipo.success || !accionesDeRutina(rutina, ctx.roles, uid).editar) forbidden();
  const pestana = pestanaDeTipo(rutina.tipo, rutina.usuarioId === uid);
  const detalle = `${rutaDeRutinas(slug)}/${rutina.id}`;
  return (
    <EditorRutina
      slug={slug}
      rutinaId={rutina.id}
      tipos={[tipo.data]}
      tipoInicial={tipo.data}
      nombre={rutina.nombre}
      notas={rutina.notas ?? ""}
      filas={rutina.ejercicios.map((e, i) =>
        filaDesdeEjercicio({ ...e, detalle: `${etiquetas.equipamiento[e.equipamiento]} · ${etiquetas.musculo[e.musculoPrimario]}` }, unidad, `e${i}`),
      )}
      unidad={unidad}
      asignadas={listado.find((r) => r.id === rutina.id)?.asignadas ?? 0}
      volver={detalle}
      migas={
        <nav className="migas" aria-label={t.detalle.migaRutinas}>
          <Link href={rutaDeRutinas(slug)}>{t.detalle.migaRutinas}</Link>
          <span aria-hidden="true">/</span>
          <Link href={urlDePestana(slug, pestana)}>{t.pestanas[pestana]}</Link>
          <span aria-hidden="true">/</span>
          <Link href={detalle}>{rutina.nombre}</Link>
          <span aria-hidden="true">/</span>
          <span>{t.editor.migaEditar}</span>
        </nav>
      }
    />
  );
}

export default function PaginaEditar(props: PageProps<"/panel/[cadena]/rutinas/[id]/editar">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Editar {...props} />
    </Suspense>
  );
}
