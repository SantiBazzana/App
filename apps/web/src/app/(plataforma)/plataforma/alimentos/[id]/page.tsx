import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { FormAlimento } from "@/componentes/plataforma/FormAlimento";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { obtener } from "@/lib/plataforma/paginas";
import { leerAlimentoGlobal } from "@/lib/plataforma/servicio";

const t = textos.plataforma.alimentos;
const texto = (n: number | null) => (n === null ? "" : String(n));

/** Editar un alimento global (C-44, mockup 9). */
async function PaginaAlimento({ params }: PageProps<"/plataforma/alimentos/[id]">) {
  const { id } = await params;
  const { alimento: a, porciones } = obtener(await leerAlimentoGlobal(await contextoDelPedido(), id));
  return (
    <>
      <div className="miga">
        <Link href="/plataforma/alimentos">{textos.plataforma.nav.alimentos}</Link> / {a.nombre}
      </div>
      <div className="cab">
        <div>
          <h1>{t.editarTitulo}</h1>
          <p className="muted">{t.editarTexto}</p>
        </div>
      </div>
      <FormAlimento
        datos={{
          id: a.id,
          nombre: a.nombre,
          marca: a.marca ?? "",
          categoria: a.categoria ?? "otros",
          kcal: String(a.kcal_100g),
          proteinas: String(a.proteinas_100g),
          carbohidratos: String(a.carbohidratos_100g),
          grasas: String(a.grasas_100g),
          fibra: texto(a.fibra_100g),
          azucares: texto(a.azucares_100g),
          sodioMg: texto(a.sodio_mg_100g),
          codigoBarras: a.codigo_barras ?? "",
          sinonimos: a.sinonimos.join(", "),
          verificado: a.verificado,
          porciones: porciones.map((p) => ({ nombre: p.nombre, gramos: String(p.gramos) })),
        }}
      />
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/alimentos/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaAlimento {...props} />
    </Suspense>
  );
}
