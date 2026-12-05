import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { tokensOscuro } from "@app/ui-tokens";
import { CabeceraCadena, opcionesDePlan } from "@/componentes/plataforma/Cadena";
import { FormMarca } from "@/componentes/plataforma/FormMarca";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { obtener } from "@/lib/plataforma/paginas";
import { leerCadena, listarPlanes } from "@/lib/plataforma/servicio";

/** Detalle de una cadena: datos y marca (mockup 3). */
async function PaginaMarca({ params }: PageProps<"/plataforma/cadenas/[id]">) {
  const { id } = await params;
  const ctx = await contextoDelPedido();
  const cadena = obtener(await leerCadena(ctx, id));
  const planes = obtener(await listarPlanes(ctx));
  const g = cadena.gimnasio;
  return (
    <>
      <CabeceraCadena cadena={cadena} />
      <FormMarca
        datos={{
          gimnasioId: g.id,
          nombre: g.nombre,
          nombreApp: g.nombre_app ?? "",
          colorAcento: g.color_acento ?? tokensOscuro.brandAccent,
          logoUrl: cadena.logoUrl,
          logoNombre: g.logo_path ? (g.logo_path.split("/").pop() ?? null) : null,
          planId: g.plan_id ?? "",
        }}
        planes={opcionesDePlan(planes)}
      />
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/cadenas/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaMarca {...props} />
    </Suspense>
  );
}
