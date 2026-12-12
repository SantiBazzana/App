import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { rutaDeDesafios } from "@/componentes/panel/Desafios";
import { FormDesafio } from "@/componentes/panel/FormDesafio";
import { textos } from "@/i18n/es-AR";
import { ejerciciosParaDesafio, listarDesafios } from "@/lib/panel/desafios";
import { exigirSeccion } from "@/lib/panel/guardas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.desafios;

async function Editar({ params }: PageProps<"/panel/[cadena]/desafios/[id]/editar">) {
  const { cadena: slug, id } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "desafios");
  const supabase = await clienteServidor();
  const [{ hoy, desafios }, ejercicios] = await Promise.all([
    listarDesafios(supabase, ctx.cadena.id),
    ejerciciosParaDesafio(supabase, ctx.cadena.id),
  ]);
  const d = desafios.find((x) => x.id === id);
  if (!d || d.estado === "terminado") notFound();
  const volver = `${rutaDeDesafios(slug)}/${d.id}`;
  return (
    <>
      <nav className="migas" aria-label={t.titulo}>
        <Link href={rutaDeDesafios(slug)}>{t.titulo}</Link>
        <span aria-hidden="true">/</span>
        <Link href={volver}>{d.titulo}</Link>
        <span aria-hidden="true">/</span>
        <span>{t.form.migaEditar}</span>
      </nav>
      <div className="cab">
        <h1>{t.form.editarTitulo}</h1>
      </div>
      <FormDesafio slug={slug} hoy={hoy} desafio={d} ejercicios={ejercicios} volver={volver} />
    </>
  );
}

export default function PaginaEditarDesafio(props: PageProps<"/panel/[cadena]/desafios/[id]/editar">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Editar {...props} />
    </Suspense>
  );
}
