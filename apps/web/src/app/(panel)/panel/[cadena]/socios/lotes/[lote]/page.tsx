import { resumenLote } from "@app/shared";
import { forbidden, notFound } from "next/navigation";
import { Suspense } from "react";
import { reenviarInvitacionAccion } from "@/app/(panel)/panel/[cadena]/acciones";
import { PersonasDelLote } from "@/componentes/invitaciones/PersonasDelLote";
import { BotonAccion } from "@/componentes/panel/Dialogo";
import { Icono } from "@/componentes/panel/Icono";
import { Cabecera, Volver } from "@/componentes/panel/Partes";
import { textos } from "@/i18n/es-AR";
import { lotes as listarLotes, personasDeLote } from "@/lib/invitaciones/nucleo";
import { exigirSeccion } from "@/lib/panel/guardas";
import { rolPrincipal } from "@/lib/panel/secciones";
import { contextoDelPanel } from "@/lib/panel/servidor";
import { urlDeSocios } from "@/lib/panel/socios";
import { fechaCorta, minutosParaReenviar } from "@/lib/plataforma/formato";
import { clienteServidor } from "@/lib/supabase/servidor";

const t = textos.panel.socios.lotes;
const tl = textos.plataforma.lote;

/** Avance de un lote (mockup 9): el admin de sede ve solo las filas de sus sedes (design D4). */
async function Lote({ params }: { params: Promise<{ cadena: string; lote: string }> }) {
  const { cadena: slug, lote: loteId } = await params;
  const ctx = exigirSeccion(await contextoDelPanel(slug), "socios");
  if (rolPrincipal(ctx.roles) === "entrenador") forbidden();
  const supabase = await clienteServidor();
  const lote = (await listarLotes(supabase, ctx.cadena.id)).find((l) => l.id === loteId);
  if (!lote) notFound();
  const personas = await personasDeLote(supabase, loteId);
  const r = resumenLote(personas);
  const aReenviar = personas
    .filter((p) => p.estado === "sin_enviar" || p.estado === "error_envio" || ((p.estado === "pendiente" || p.estado === "vencida") && minutosParaReenviar(p.enviada_en) === 0))
    .map((p) => p.id);
  const kpis = [
    { valor: r.sumada, texto: tl.estados.sumada },
    { valor: r.pendiente + r.sin_enviar, texto: tl.estados.pendiente },
    { valor: r.error_envio, texto: tl.estados.error_envio },
    { valor: r.vencida, texto: tl.estados.vencida },
  ];

  return (
    <>
      <Volver href={urlDeSocios(slug, { vista: "lotes" })} texto={t.volver} />
      <Cabecera titulo={lote.nombre_archivo} bajada={`${lote.creado_por ?? ""} · ${t.loteBajada(fechaCorta(lote.creado_en))}`}>
        {aReenviar.length > 0 ? (
          <div className="grupo-botones">
            <BotonAccion accion={reenviarInvitacionAccion} ocultos={{ cadena: slug }} repetidos={{ id: aReenviar }} className="btn btn-primario">
              <Icono nombre="reenviar" />
              {t.reenviarPendientes(aReenviar.length)}
            </BotonAccion>
          </div>
        ) : null}
      </Cabecera>
      <div className="kpis">
        {kpis.map((k) => (
          <div key={k.texto} className="kpi">
            <b>{k.valor}</b>
            <span>{k.texto}</span>
          </div>
        ))}
      </div>
      <PersonasDelLote personas={personas} ocultos={{ cadena: slug }} reenviarAccion={reenviarInvitacionAccion} />
      <p className="xs muted arriba">{t.nota}</p>
    </>
  );
}

export default function PaginaLote({ params }: PageProps<"/panel/[cadena]/socios/lotes/[lote]">) {
  return (
    <Suspense fallback={<p className="cargando">{textos.panel.cargando}</p>}>
      <Lote params={params} />
    </Suspense>
  );
}
