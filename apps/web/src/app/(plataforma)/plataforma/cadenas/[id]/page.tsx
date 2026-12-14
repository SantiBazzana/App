import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { tokensOscuro } from "@app/ui-tokens";
import { CabeceraCadena } from "@/componentes/plataforma/Cadena";
import { FormMarca } from "@/componentes/plataforma/FormMarca";
import { ModuloIa } from "@/componentes/plataforma/ModuloIa";
import { ModuloMaquinas } from "@/componentes/plataforma/ModuloMaquinas";
import { ZonaBaja } from "@/componentes/plataforma/ZonaBaja";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { obtener } from "@/lib/plataforma/paginas";
import { leerCadena } from "@/lib/plataforma/servicio";

/** Detalle de una cadena: datos, marca (mockup 3 de C-08) y módulos (mockup 7 de C-38). */
async function PaginaMarca({ params }: PageProps<"/plataforma/cadenas/[id]">) {
  const { id } = await params;
  const ctx = await contextoDelPedido();
  const cadena = obtener(await leerCadena(ctx, id));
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
        }}
      />
      <ModuloIa gimnasioId={g.id} cadena={g.nombre} activo={g.ia_habilitada} editable={g.estado !== "baja"} />
      <ModuloMaquinas gimnasioId={g.id} cadena={g.nombre} activo={g.modulo_qr_maquinas} />
      {g.estado !== "baja" ? <ZonaBaja gimnasioId={g.id} cadena={g.nombre} slug={g.slug} /> : null}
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
