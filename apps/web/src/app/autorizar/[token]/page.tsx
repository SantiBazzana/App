import { Suspense } from "react";
import { textos } from "@/i18n/es-AR";
import { Aviso } from "@/componentes/tutor/Aviso";
import { FormularioTutor } from "@/componentes/tutor/FormularioTutor";
import { Marco } from "@/componentes/tutor/Marco";
import { baseDelTutor } from "@/lib/tutor/base";
import { verPedido } from "@/lib/tutor/servicio";

const t = textos.tutor;

/** El enlace del mail al tutor (mockups 8 a 10). Abrirla no autoriza ni gasta el enlace. */
async function Pedido({ params }: Pick<PageProps<"/autorizar/[token]">, "params">) {
  const { token } = await params;
  const base = baseDelTutor();
  const pedido = base ? await verPedido(base, token) : null;
  if (!pedido) {
    return (
      <Marco>
        <Aviso titulo={t.invalidoTitulo} texto={t.invalidoTexto} />
      </Marco>
    );
  }
  return (
    <Marco marca={pedido.marca}>
      <FormularioTutor token={token} nombre={pedido.nombre} titulo={t.titulo(`${pedido.nombre} ${pedido.inicial}.`)} />
    </Marco>
  );
}

export default function PaginaAutorizar({ params }: PageProps<"/autorizar/[token]">) {
  return (
    <Suspense fallback={<p className="texto-tenue">{textos.tutor.cargando}</p>}>
      <Pedido params={params} />
    </Suspense>
  );
}
