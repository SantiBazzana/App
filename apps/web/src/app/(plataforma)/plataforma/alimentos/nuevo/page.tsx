import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { FormAlimento } from "@/componentes/plataforma/FormAlimento";
import { textos } from "@/i18n/es-AR";
import { conVariables } from "@/lib/plataforma/formato";

const t = textos.plataforma.alimentos;
const unico = (v: string | string[] | undefined, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const numero = (v: string | string[] | undefined) => {
  const n = Number(unico(v, 12));
  return Number.isFinite(n) && unico(v, 12) !== "" ? String(n) : "";
};

/**
 * Nuevo alimento global (C-44, mockup 9). C-45 (mockup 11): «Crear global» en Códigos de barras llega
 * con el código y la mediana de lo que cargaron los socios; el formulario es el mismo y se revisa
 * con el envase antes de guardar.
 */
async function PaginaNuevo({ searchParams }: PageProps<"/plataforma/alimentos/nuevo">) {
  const q = await searchParams;
  const socios = Math.max(0, Math.trunc(Number(unico(q.socios, 6)) || 0));
  return (
    <>
      <div className="miga">
        <Link href="/plataforma/alimentos">{textos.plataforma.nav.alimentos}</Link> / {t.nuevoTitulo}
      </div>
      <div className="cab">
        <div>
          <h1>{t.nuevoTitulo}</h1>
          <p className="muted">{socios > 0 ? conVariables(t.precargado, { socios: socios.toLocaleString("es-AR") }) : t.nuevoTexto}</p>
        </div>
      </div>
      <FormAlimento
        datos={{
          id: null,
          nombre: unico(q.nombre, 120),
          marca: unico(q.marca, 80),
          categoria: "otros",
          kcal: numero(q.kcal),
          proteinas: numero(q.proteinas),
          carbohidratos: numero(q.carbohidratos),
          grasas: numero(q.grasas),
          fibra: "",
          azucares: "",
          sodioMg: "",
          codigoBarras: unico(q.codigo, 14).replace(/[^0-9]/g, ""),
          sinonimos: "",
          verificado: false,
          porciones: [],
        }}
      />
    </>
  );
}

/** Lee los parámetros por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/alimentos/nuevo">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaNuevo {...props} />
    </Suspense>
  );
}
