import { metasVigentes } from "@app/shared";
import Link from "next/link";
import { Suspense } from "react";
import { EditorDieta } from "@/componentes/panel/EditorDieta";
import { EstadoVacio } from "@/componentes/panel/Base";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { dietaParaEditar, fichaDeNutricion } from "@/lib/panel/nutricion";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.nutricion;

/** Armador de la dieta (C-55, mockups 4 a 7). Arranca del borrador o, si no hay, de la publicada. */
async function Armador({ params }: PageProps<"/panel/[cadena]/nutricion/[socio]/dieta">) {
  const { cadena: slug, socio } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "nutricion");
  const supabase = await clienteServidor();
  const ficha = await fichaDeNutricion(supabase, ctx.cadena.id, socio, 7);
  const base = `/panel/${slug}/nutricion`;

  if (ficha.resultado === "NO_DISPONIBLE") {
    return (
      <section className="caja">
        <EstadoVacio
          icono="candado"
          titulo={t.noDisponibleTitulo}
          texto={t.noDisponibleTexto}
          accion={
            <Link className="btn btn-secundario" href={base}>
              {t.volver}
            </Link>
          }
        />
      </section>
    );
  }

  const dieta = await dietaParaEditar(supabase, ctx.cadena.id, socio);
  const vigentes = metasVigentes(ficha.metas);
  const meta = vigentes.find((m) => m.tipoDia === "todos") ?? vigentes.find((m) => m.tipoDia === "entreno") ?? null;

  return (
    <>
      <p className="migas sm muted">
        <Link href={base}>{t.titulo}</Link> / <Link href={`${base}/${socio}`}>{ficha.nombre}</Link> / {t.armador.miga}
      </p>
      <EditorDieta slug={slug} socio={socio} nombreSocio={ficha.nombre ?? ""} dieta={dieta} meta={meta} />
    </>
  );
}

export default function PaginaArmador(props: PageProps<"/panel/[cadena]/nutricion/[socio]/dieta">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Armador {...props} />
    </Suspense>
  );
}
