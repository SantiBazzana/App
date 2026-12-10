import { tokensOscuro } from "@app/ui-tokens";
import { Suspense } from "react";
import { FormMarcaPanel } from "@/componentes/marca/FormMarcaPanel";
import { Cabecera } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { inicial } from "@/lib/panel/marca";
import { cargarMarca } from "@/lib/panel/marca-servicio";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.marca;

/** Marca (mockups 1–6, design D1–D7): solo el Jefe de Administradores; el resto recibe 403. */
async function Marca({ params }: { params: Promise<{ cadena: string }> }) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "marca");
  const m = await cargarMarca(await clienteServidor(), ctx.cadena.id);
  return (
    <>
      <Cabecera titulo={t.titulo} bajada={t.bajada} />
      <FormMarcaPanel
        datos={{
          slug,
          nombre: m.nombre,
          nombreApp: m.nombreApp,
          color: m.colorAcento ?? tokensOscuro.brandAccent,
          logoUrl: m.logoUrl,
          logoNombre: m.logoNombre,
          inicial: inicial(m.nombreApp ?? m.nombre),
        }}
      />
    </>
  );
}

export default function PaginaMarca({ params }: PageProps<"/panel/[cadena]/marca">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Marca params={params} />
    </Suspense>
  );
}
