import Link from "next/link";
import { forbidden } from "next/navigation";
import { Suspense } from "react";
import { EditorRutina } from "@/componentes/panel/EditorRutina";
import { rutaDeRutinas, urlDePestana } from "@/componentes/panel/Rutinas";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { puedeCrear, TIPOS_EDITABLES, unidadDePeso } from "@/lib/panel/rutinas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.rutinas;

/** Nueva rutina (mockup 4): el tipo se elige al crear y después no cambia (D6). */
async function Nueva({ params, searchParams }: PageProps<"/panel/[cadena]/rutinas/nueva">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "rutinas");
  const tipos = TIPOS_EDITABLES.filter((x) => puedeCrear(x, ctx.roles));
  if (tipos.length === 0) forbidden();
  const pedido = (await searchParams).tipo;
  const tipo = tipos.find((x) => x === pedido) ?? tipos[0] ?? "plantilla_entrenador";
  const unidad = await unidadDePeso(await clienteServidor(), ctx.cadena.id, ctx.persona.id);
  const pestana = tipo === "plantilla_gimnasio" ? "gimnasio" : "mias";
  return (
    <EditorRutina
      slug={slug}
      rutinaId={null}
      tipos={tipos}
      tipoInicial={tipo}
      nombre=""
      notas=""
      filas={[]}
      unidad={unidad}
      asignadas={0}
      volver={urlDePestana(slug, pestana)}
      migas={
        <nav className="migas" aria-label={t.detalle.migaRutinas}>
          <Link href={rutaDeRutinas(slug)}>{t.detalle.migaRutinas}</Link>
          <span aria-hidden="true">/</span>
          <Link href={urlDePestana(slug, pestana)}>{t.pestanas[pestana]}</Link>
          <span aria-hidden="true">/</span>
          <span>{t.editor.migaNueva}</span>
        </nav>
      }
    />
  );
}

export default function PaginaNueva(props: PageProps<"/panel/[cadena]/rutinas/nueva">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Nueva {...props} />
    </Suspense>
  );
}
