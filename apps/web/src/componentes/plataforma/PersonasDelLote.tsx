"use client";

import type { EstadoInvitacionLote } from "@app/shared";
import { useState } from "react";
import { reenviarAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import { conVariables, fechaHora, minutosParaReenviar } from "@/lib/plataforma/formato";
import type { PersonaDeLote } from "@/lib/plataforma/servicio";
import { BotonEnviar, FormularioAccion } from "./FormularioAccion";

const t = textos.plataforma.lote;
const ORDEN: EstadoInvitacionLote[] = ["pendiente", "sumada", "sin_enviar", "error_envio", "vencida", "revocada"];
const INSIGNIA: Record<EstadoInvitacionLote, string> = {
  sumada: "i-ok",
  pendiente: "i-info",
  sin_enviar: "i-aviso",
  error_envio: "i-error",
  vencida: "i-neutra",
  revocada: "i-neutra",
};

function ultimoMail(p: PersonaDeLote): string {
  if (p.estado === "error_envio" && p.error_envio) return p.error_envio;
  if (!p.enviada_en) return "—";
  return conVariables(p.envios === 1 ? t.unEnvio : t.envios, { fecha: fechaHora(p.enviada_en), n: p.envios });
}

function BotonFila({ p, gimnasioId }: { p: PersonaDeLote; gimnasioId: string }) {
  if (p.estado === "sumada" || p.estado === "revocada") return null;
  const espera = p.estado === "pendiente" ? minutosParaReenviar(p.enviada_en) : 0;
  const texto =
    espera > 0
      ? conVariables(t.reenviarEn, { min: espera })
      : p.estado === "error_envio"
        ? t.reintentar
        : p.estado === "sin_enviar"
          ? t.enviar
          : p.estado === "vencida"
            ? t.renovar
            : t.reenviar;
  return (
    <FormularioAccion accion={reenviarAccion} ocultos={{ gimnasioId, id: p.id }}>
      <BotonEnviar className="btn btn-secundario btn-chico" disabled={espera > 0}>
        {texto}
      </BotonEnviar>
    </FormularioAccion>
  );
}

/** Lista del avance de un lote con filtro por estado y búsqueda (mockup 7). */
export function PersonasDelLote({ personas, gimnasioId }: { personas: PersonaDeLote[]; gimnasioId: string }) {
  const [filtro, setFiltro] = useState<EstadoInvitacionLote | "todas">("todas");
  const [busqueda, setBusqueda] = useState("");
  const cuenta = (e: EstadoInvitacionLote) => personas.filter((p) => p.estado === e).length;
  const q = busqueda.trim().toLowerCase();
  const visibles = personas.filter(
    (p) => (filtro === "todas" || p.estado === filtro) && (!q || `${p.nombre ?? ""} ${p.email}`.toLowerCase().includes(q)),
  );
  const c = t.columnas;

  return (
    <div className="caja">
      <div className="caja-cab">
        <div className="chips" role="group" aria-label={t.filtrar}>
          <button type="button" className="chip" aria-pressed={filtro === "todas"} onClick={() => setFiltro("todas")}>
            {conVariables(t.todas, { n: personas.length })}
          </button>
          {ORDEN.filter((e) => cuenta(e) > 0).map((e) => (
            <button key={e} type="button" className="chip" aria-pressed={filtro === e} onClick={() => setFiltro(e)}>
              {conVariables(t.chip, { estado: t.estados[e], n: cuenta(e) })}
            </button>
          ))}
        </div>
        <input
          className="control control-filtro"
          type="search"
          placeholder={t.buscar}
          aria-label={t.buscar}
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />
      </div>
      {visibles.length === 0 ? (
        <p className="sm muted">{t.sinResultados}</p>
      ) : (
        <table className="tabla">
          <thead>
            <tr>
              <th>{c.persona}</th>
              <th>{c.sede}</th>
              <th>{c.estado}</th>
              <th>{c.ultimoMail}</th>
              <th className="der" />
            </tr>
          </thead>
          <tbody>
            {visibles.map((p) => (
              <tr key={p.id}>
                <td className="principal">
                  <b>{p.nombre}</b>
                  <div className="xs muted">{p.email}</div>
                </td>
                <td data-l={c.sede}>{p.sede}</td>
                <td>
                  <span className={`insignia ${INSIGNIA[p.estado]}`}>{t.estado[p.estado]}</span>
                </td>
                <td className="sm muted" data-l={c.ultimoMail}>
                  {ultimoMail(p)}
                </td>
                <td className="der acciones">
                  <BotonFila p={p} gimnasioId={gimnasioId} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
