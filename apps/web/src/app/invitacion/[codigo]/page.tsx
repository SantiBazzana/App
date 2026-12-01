import { Suspense } from "react";
import { CopiarCodigo } from "@/componentes/CopiarCodigo";
import { LogoProvisorio } from "@/componentes/LogoProvisorio";
import { textos } from "@/i18n/es-AR";

/**
 * Landing pública de una invitación (C-07 D8, mockup 9). No consulta la base: la página es la
 * misma para cualquier código, así no revela si existe ni de qué gimnasio es.
 */
export default function PaginaInvitacion({ params }: PageProps<"/invitacion/[codigo]">) {
  const t = textos.invitacion;
  return (
    <main className="acceso">
      <div className="tarjeta">
        <LogoProvisorio />
        <h1>{t.titulo}</h1>
        <ol className="pasos">
          <li><b>{t.paso1}</b>{t.paso1Detalle}</li>
          <li><b>{t.paso2}</b>{t.paso2Detalle}</li>
          <li>{t.paso3Inicio}<b>{t.paso3}</b>{t.paso3Detalle}</li>
        </ol>
        <Suspense>
          <Codigo params={params} />
        </Suspense>
        <div className="tiendas">
          <span className="tienda">{t.appStore}</span>
          <span className="tienda">{t.googlePlay}</span>
        </div>
      </div>
    </main>
  );
}

/** El código de la URL, limpio: solo letras y números, en mayúsculas y hasta 12 caracteres. */
async function Codigo({ params }: { params: PageProps<"/invitacion/[codigo]">["params"] }) {
  const { codigo } = await params;
  const limpio = decodeURIComponent(codigo).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  return <CopiarCodigo codigo={limpio} />;
}
