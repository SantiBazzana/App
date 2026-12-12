import Link from "next/link";
import { Suspense } from "react";
import { rutaDeDesafios } from "@/componentes/panel/Desafios";
import { FormDesafio } from "@/componentes/panel/FormDesafio";
import { Cabecera } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { ejerciciosParaDesafio, listarDesafios } from "@/lib/panel/desafios";
import { exigirSeccion } from "@/lib/panel/guardas";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.desafios;

async function Nuevo({ params }: PageProps<"/panel/[cadena]/desafios/nuevo">) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "desafios");
  const supabase = await clienteServidor();
  const [{ hoy }, ejercicios] = await Promise.all([listarDesafios(supabase, ctx.cadena.id), ejerciciosParaDesafio(supabase, ctx.cadena.id)]);
  return (
    <>
      <nav className="migas" aria-label={t.titulo}>
        <Link href={rutaDeDesafios(slug)}>{t.titulo}</Link>
        <span aria-hidden="true">/</span>
        <span>{t.form.nuevoTitulo}</span>
      </nav>
      <Cabecera titulo={t.form.nuevoTitulo} bajada={t.form.nuevoBajada} />
      <FormDesafio slug={slug} hoy={hoy} desafio={null} ejercicios={ejercicios} volver={rutaDeDesafios(slug)} />
    </>
  );
}

export default function PaginaNuevoDesafio(props: PageProps<"/panel/[cadena]/desafios/nuevo">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Nuevo {...props} />
    </Suspense>
  );
}
