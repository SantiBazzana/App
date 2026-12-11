import Link from "next/link";
import { forbidden, notFound } from "next/navigation";
import { Suspense } from "react";
import { AsignarRutina } from "@/componentes/panel/AsignarRutina";
import { rutaDeRutinas } from "@/componentes/panel/Rutinas";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { accionesDeRutina, obtenerRutina, sociosParaAsignar } from "@/lib/panel/rutinas";
import { listarSedes } from "@/lib/panel/sedes";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.rutinas;

/** Asignar a socios (mockup 6): solo el entrenador, entre los socios que le comparten su progreso. */
async function Asignar({ params }: PageProps<"/panel/[cadena]/rutinas/[id]/asignar">) {
  const { cadena: slug, id } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "rutinas");
  const supabase = await clienteServidor();
  const uid = ctx.persona.id;
  const rutina = await obtenerRutina(supabase, ctx.cadena.id, id, uid);
  if (!rutina) notFound();
  if (!accionesDeRutina(rutina, ctx.roles, uid).asignar) forbidden();
  const [socios, sedes] = await Promise.all([
    sociosParaAsignar(supabase, ctx.cadena.id),
    ctx.sedes === "todas" ? listarSedes(supabase, ctx.cadena.id) : Promise.resolve(ctx.sedes),
  ]);
  const nombreDeSede = new Map(sedes.map((s) => [s.id, s.nombre]));
  const detalle = `${rutaDeRutinas(slug)}/${rutina.id}`;
  return (
    <>
      <nav className="migas" aria-label={t.detalle.migaRutinas}>
        <Link href={rutaDeRutinas(slug)}>{t.detalle.migaRutinas}</Link>
        <span aria-hidden="true">/</span>
        <Link href={detalle}>{rutina.nombre}</Link>
        <span aria-hidden="true">/</span>
        <span>{t.asignar.migaAsignar}</span>
      </nav>
      <div className="cab">
        <div>
          <h1>{t.asignar.titulo(rutina.nombre)}</h1>
          <p className="muted">{rutina.esPlantilla ? t.asignar.bajadaPlantilla : t.asignar.bajadaRutina}</p>
        </div>
      </div>
      <AsignarRutina
        slug={slug}
        rutina={{ id: rutina.id, nombre: rutina.nombre, esPlantilla: rutina.esPlantilla }}
        socios={socios.map((s) => ({ ...s, sedes: s.sedes.map((x) => nombreDeSede.get(x)).filter(Boolean).join(" · ") }))}
        volver={detalle}
      />
    </>
  );
}

export default function PaginaAsignar(props: PageProps<"/panel/[cadena]/rutinas/[id]/asignar">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Asignar {...props} />
    </Suspense>
  );
}
