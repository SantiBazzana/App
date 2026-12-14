import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import Link from "next/link";
import { FormNuevaCadena } from "@/componentes/plataforma/FormNuevaCadena";
import { textos } from "@/i18n/es-AR";

const t = textos.plataforma;

/** Nueva cadena (mockup 2). */
function PaginaNuevaCadena() {
  return (
    <>
      <div className="miga">
        <Link href="/plataforma">{t.cadenas.titulo}</Link> / {t.nueva.titulo}
      </div>
      <div className="cab">
        <div>
          <h1>{t.nueva.titulo}</h1>
          <p className="muted">{t.nueva.texto}</p>
        </div>
      </div>
      <div className="caja caja-angosta">
        <FormNuevaCadena />
      </div>
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina() {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaNuevaCadena />
    </Suspense>
  );
}
