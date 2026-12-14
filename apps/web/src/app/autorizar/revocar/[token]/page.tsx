import { Suspense } from "react";
import { textos } from "@/i18n/es-AR";
import { Aviso } from "@/componentes/tutor/Aviso";
import { FormularioRevocar } from "@/componentes/tutor/FormularioRevocar";
import { Marco } from "@/componentes/tutor/Marco";
import { baseDelTutor } from "@/lib/tutor/base";
import { verAutorizacion } from "@/lib/tutor/servicio";

const t = textos.tutor;

/** El enlace para revocar del mail de confirmación (mockup 11). */
async function Revocacion({ params }: Pick<PageProps<"/autorizar/revocar/[token]">, "params">) {
  const { token } = await params;
  const base = baseDelTutor();
  const autorizacion = base ? await verAutorizacion(base, token) : null;
  if (!autorizacion) {
    return (
      <Marco>
        <Aviso titulo={t.invalidoTitulo} texto={t.invalidoTexto} />
      </Marco>
    );
  }
  return (
    <Marco marca={autorizacion.marca}>
      <FormularioRevocar token={token} nombre={autorizacion.nombre} />
    </Marco>
  );
}

export default function PaginaRevocar({ params }: PageProps<"/autorizar/revocar/[token]">) {
  return (
    <Suspense fallback={<p className="texto-tenue">{textos.tutor.cargando}</p>}>
      <Revocacion params={params} />
    </Suspense>
  );
}
