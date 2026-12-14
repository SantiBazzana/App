import Link from "next/link";
import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { FormEjercicio } from "@/componentes/plataforma/FormEjercicio";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { obtener } from "@/lib/plataforma/paginas";
import { leerEjercicioGlobal } from "@/lib/plataforma/servicio";

const t = textos.plataforma.ejercicios;

/** Editar un ejercicio global (C-44, mockup 7). */
async function PaginaEjercicio({ params }: PageProps<"/plataforma/ejercicios/[id]">) {
  const { id } = await params;
  const e = obtener(await leerEjercicioGlobal(await contextoDelPedido(), id));
  return (
    <>
      <div className="miga">
        <Link href="/plataforma/ejercicios">{textos.plataforma.nav.ejercicios}</Link> / {e.nombre}
      </div>
      <div className="cab">
        <div>
          <h1>{t.editarTitulo}</h1>
          <p className="muted">{t.editarTexto}</p>
        </div>
      </div>
      <FormEjercicio
        datos={{
          id: e.id,
          nombre: e.nombre,
          equipamiento: e.equipamiento,
          tipo: e.tipo,
          musculoPrimario: e.musculo_primario,
          musculosSecundarios: e.musculos_secundarios,
          instrucciones: e.instrucciones ?? "",
          erroresComunes: e.errores_comunes ?? "",
        }}
      />
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/ejercicios/[id]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaEjercicio {...props} />
    </Suspense>
  );
}
