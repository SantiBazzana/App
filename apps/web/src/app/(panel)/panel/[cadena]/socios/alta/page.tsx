import { Suspense } from "react";
import { confirmarAltaPanelAccion, revisarAltaPanelAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { AltaMasiva } from "@/componentes/invitaciones/AltaMasiva";
import { Cabecera, Volver } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { exigirSeccion } from "@/lib/panel/guardas";
import { rolPrincipal } from "@/lib/panel/secciones";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { urlDeSocios } from "@/lib/panel/socios";
import { forbidden } from "next/navigation";

const t = textos.panel.socios.lotes;

/** Alta masiva desde el panel (mockup 8, design D4): la misma de la plataforma, con el alcance del rol. */
async function Alta({ params }: { params: Promise<{ cadena: string }> }) {
  const { cadena: slug } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "socios");
  if (rolPrincipal(ctx.roles) === "entrenador") forbidden();
  return (
    <>
      <Volver href={urlDeSocios(slug, { vista: "lotes" })} texto={t.volver} />
      <Cabecera titulo={t.alta} bajada={t.altaBajada} />
      <AltaMasiva
        ocultos={{ cadena: slug }}
        nombreApp={ctx.cadena.nombre}
        revisarAccion={revisarAltaPanelAccion}
        confirmarAccion={confirmarAltaPanelAccion}
      />
    </>
  );
}

export default function PaginaAlta({ params }: PageProps<"/panel/[cadena]/socios/alta">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Alta params={params} />
    </Suspense>
  );
}
