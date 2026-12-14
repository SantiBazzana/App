import { headers } from "next/headers";
import { connection } from "next/server";
import { Suspense } from "react";
import { textos } from "@/i18n/es-AR";
import { Informe } from "@/componentes/compartido/Informe";
import { abrirEnlace, type EnlaceParaVer } from "@/lib/compartido/servicio";
import { clienteDeCompartido } from "@/lib/supabase/servicio";

const t = textos.compartido;

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div role="status" className="compartido-tarjeta">
      <h1>{titulo}</h1>
      <p className="texto-tenue">{texto}</p>
    </div>
  );
}

/** El enlace se revisa en cada pedido (mockups 9 a 12): nada de esto se cachea. */
async function Enlace({ params }: Pick<PageProps<"/compartido/[token]">, "params">) {
  await connection();
  const { token } = await params;
  const pedido = await headers();
  // En Vercel el primer valor es el del visitante; sin encabezado, todos comparten el mismo cupo.
  const origen = pedido.get("x-real-ip") ?? pedido.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "sin-origen";
  const supabase = clienteDeCompartido();
  const enlace: EnlaceParaVer = supabase ? await abrirEnlace(supabase, token, origen) : { estado: "no_disponible" };
  if (enlace.estado === "demasiados") return <Aviso titulo={t.intentosTitulo} texto={t.intentosTexto} />;
  if (enlace.estado !== "ok") return <Aviso titulo={t.noDisponibleTitulo} texto={t.noDisponibleTexto} />;
  return <Informe enlace={enlace} />;
}

export default function PaginaCompartida({ params }: PageProps<"/compartido/[token]">) {
  return (
    <Suspense fallback={<p className="texto-tenue">{t.cargando}</p>}>
      <Enlace params={params} />
    </Suspense>
  );
}
