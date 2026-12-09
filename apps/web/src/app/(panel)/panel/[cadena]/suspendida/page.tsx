import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Icono } from "@/componentes/panel/Icono";
import { textos } from "@/i18n/es-AR";
import { contextoDelPanel } from "@/lib/panel/servidor";

const t = textos.panel;

/** Aviso de cadena suspendida (spec panel-del-gimnasio): si la cadena está activa, vuelve al Inicio. */
async function Aviso({ params }: { params: Promise<{ cadena: string }> }) {
  const { cadena: slug } = await params;
  const ctx = await contextoDelPanel(slug);
  if (ctx.acceso !== "suspendida") redirect(`/panel/${slug}`); // el layout ya cortó a quien no tiene acceso
  return (
    <div className="tarjeta-centro centrada">
      <span className="burbuja">
        <Icono nombre="pausa" />
      </span>
      <h1>{t.suspendida.titulo(ctx.cadena.nombre)}</h1>
      <p className="muted">{t.suspendida.texto}</p>
      <p className="sm muted">{t.suspendida.ayuda}</p>
    </div>
  );
}

export default function PaginaSuspendida({ params }: PageProps<"/panel/[cadena]/suspendida">) {
  return (
    <Suspense fallback={<p className="cargando">{t.cargando}</p>}>
      <Aviso params={params} />
    </Suspense>
  );
}
