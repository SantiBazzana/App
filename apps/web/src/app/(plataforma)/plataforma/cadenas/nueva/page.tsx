import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import Link from "next/link";
import { opcionesDePlan } from "@/componentes/plataforma/Cadena";
import { FormNuevaCadena } from "@/componentes/plataforma/FormNuevaCadena";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { obtener } from "@/lib/plataforma/paginas";
import { listarPlanes } from "@/lib/plataforma/servicio";

const t = textos.plataforma;

/** Nueva cadena (mockup 2). */
async function PaginaNuevaCadena() {
  const planes = obtener(await listarPlanes(await contextoDelPedido()));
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
        <FormNuevaCadena planes={opcionesDePlan(planes)} />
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
