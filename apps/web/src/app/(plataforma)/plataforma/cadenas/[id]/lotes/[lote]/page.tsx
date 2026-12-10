import { Suspense } from "react";
import { Cargando } from "@/componentes/plataforma/Cargando";
import { ESTADOS_INVITACION_LOTE, resumenLote } from "@app/shared";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonEnviar, FormularioAccion } from "@/componentes/plataforma/FormularioAccion";
import { PersonasDelLote } from "@/componentes/invitaciones/PersonasDelLote";
import { textos } from "@/i18n/es-AR";
import { contextoDelPedido } from "@/lib/plataforma/contexto";
import { conVariables, fechaCorta, minutosParaReenviar } from "@/lib/plataforma/formato";
import { obtener } from "@/lib/plataforma/paginas";
import { leerCadena, listarLotes, personasDeLote } from "@/lib/plataforma/servicio";
import { reenviarAccion } from "../../../../acciones";

const t = textos.plataforma.lote;

/** Avance de un lote del alta masiva (mockup 7). */
async function PaginaLote({ params, searchParams }: PageProps<"/plataforma/cadenas/[id]/lotes/[lote]">) {
  const { id, lote: loteId } = await params;
  const { enviados, pendientes } = await searchParams;
  const ctx = await contextoDelPedido();
  const [cadena, lotes, personas] = await Promise.all([leerCadena(ctx, id), listarLotes(ctx, id), personasDeLote(ctx, loteId)]).then(
    ([c, l, p]) => [obtener(c), obtener(l), obtener(p)] as const,
  );
  const lote = lotes.find((l) => l.id === loteId);
  if (!lote) notFound();

  const resumen = resumenLote(personas);
  const sinEnviar = personas.filter((p) => p.estado === "sin_enviar" || p.estado === "error_envio").map((p) => p.id);
  const aReenviar = personas
    .filter((p) => (p.estado === "pendiente" || p.estado === "vencida") && minutosParaReenviar(p.enviada_en) === 0)
    .map((p) => p.id);
  const vence = personas.reduce<string | null>((max, p) => (max === null || p.vence_en > max ? p.vence_en : max), null);
  const kpis = (["sumada", "pendiente", "sin_enviar", "error_envio", "vencida"] as const).map((e) => ({
    estado: e,
    valor: resumen[e],
    texto: e === "sumada" ? conVariables(t.sumadasPct, { pct: resumen.porcentajeSumadas }) : t.estados[e],
  }));
  const g = cadena.gimnasio;

  return (
    <>
      <div className="miga">
        <Link href="/plataforma">{textos.plataforma.cadenas.titulo}</Link> /{" "}
        <Link href={`/plataforma/cadenas/${id}/alta`}>{conVariables(t.miga, { cadena: g.nombre })}</Link> / {t.lote}
      </div>
      <div className="cab">
        <div>
          <h1>{lote.nombre_archivo}</h1>
          <p className="muted sm">
            {conVariables(t.subtitulo, {
              fecha: fechaCorta(lote.creado_en),
              quien: lote.creado_por ?? "—",
              n: lote.invitadas,
              vence: vence ? fechaCorta(vence) : "—",
            })}
          </p>
        </div>
        <div className="grupo-botones">
          {sinEnviar.length > 0 ? (
            <FormularioAccion accion={reenviarAccion} ocultos={{ gimnasioId: id }}>
              {sinEnviar.map((x) => (
                <input key={x} type="hidden" name="id" value={x} />
              ))}
              <BotonEnviar enviando={textos.plataforma.alta.invitando}>{conVariables(t.enviarSinEnviar, { n: sinEnviar.length })}</BotonEnviar>
            </FormularioAccion>
          ) : null}
          <FormularioAccion accion={reenviarAccion} ocultos={{ gimnasioId: id }}>
            {aReenviar.map((x) => (
              <input key={x} type="hidden" name="id" value={x} />
            ))}
            <BotonEnviar className="btn btn-secundario" disabled={aReenviar.length === 0} enviando={textos.plataforma.alta.invitando}>
              {t.reenviarPendientes}
            </BotonEnviar>
          </FormularioAccion>
        </div>
      </div>
      {typeof enviados === "string" ? (
        <div className="nota nota-ok abajo" role="status">
          <span aria-hidden="true">✓</span>
          <div>
            <b>{conVariables(textos.plataforma.alta.resultado, { invitadas: lote.invitadas, enviados })}</b>
            {pendientes && pendientes !== "0" ? (
              <span className="muted">{conVariables(textos.plataforma.alta.resultadoPendientes, { n: String(pendientes) })}</span>
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="kpis">
        {kpis.map((k) => (
          <div key={k.estado} className={k.estado === "sumada" ? "kpi destacado" : "kpi"}>
            <b>{k.valor}</b>
            <span>{k.texto}</span>
          </div>
        ))}
      </div>
      <div className="barra" aria-hidden="true">
        {ESTADOS_INVITACION_LOTE.filter((e) => resumen[e] > 0).map((e) => (
          <i key={e} className={`b-${e}`} style={{ width: `${(resumen[e] / Math.max(resumen.total, 1)) * 100}%` }} />
        ))}
      </div>
      <p className="xs muted abajo">{t.nota}</p>
      <PersonasDelLote personas={personas} ocultos={{ gimnasioId: id }} reenviarAccion={reenviarAccion} />
    </>
  );
}

/** Lee la sesión por pedido: va dentro de Suspense (cacheComponents). */
export default function Pagina(props: PageProps<"/plataforma/cadenas/[id]/lotes/[lote]">) {
  return (
    <Suspense fallback={<Cargando />}>
      <PaginaLote {...props} />
    </Suspense>
  );
}
