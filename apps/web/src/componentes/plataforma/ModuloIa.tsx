"use client";

import { ANALISIS_IA_POR_SOCIO_DIA } from "@app/shared";
import { useActionState, useEffect, useId, useRef } from "react";
import { cambiarIaAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { conVariables } from "@/lib/plataforma/formato";
import { BotonEnviar, Resultado } from "./FormularioAccion";

const t = textos.plataforma.ia;
const INICIAL: EstadoAccion = { ok: null, mensaje: null };

/**
 * Tarjeta del análisis de comidas con IA en el detalle de una cadena (C-44, mockup 3, design D1).
 * Encender es directo; apagar pide confirmación en un diálogo, igual que el módulo de máquinas.
 */
export function ModuloIa({ gimnasioId, cadena, activo, editable }: { gimnasioId: string; cadena: string; activo: boolean; editable: boolean }) {
  const [estado, enviar] = useActionState(cambiarIaAccion, INICIAL);
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    if (estado.ok !== null) dialogo.current?.close();
  }, [estado]);

  const ocultos = (valor: "0" | "1") => (
    <>
      <input type="hidden" name="gimnasioId" value={gimnasioId} />
      <input type="hidden" name="activo" value={valor} />
    </>
  );

  return (
    <section className="caja caja-angosta separada" aria-labelledby={`${id}-titulo`}>
      <div className="caja-cab">
        <h2 id={`${id}-titulo`}>{t.titulo}</h2>
        <span className={`insignia ${activo ? "i-info" : "i-neutra"}`}>{activo ? t.encendido : t.apagado}</span>
      </div>
      <div className="interruptor">
        <div>
          <b id={`${id}-t`}>{t.texto}</b>
          <p className="sm muted" id={`${id}-d`}>
            {conVariables(t.bajada, { tope: ANALISIS_IA_POR_SOCIO_DIA })}
          </p>
        </div>
        {activo ? (
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked="true"
            aria-labelledby={`${id}-t`}
            aria-describedby={`${id}-d`}
            disabled={!editable}
            onClick={() => dialogo.current?.showModal()}
          />
        ) : (
          <form action={enviar}>
            {ocultos("1")}
            <button
              type="submit"
              className="switch"
              role="switch"
              aria-checked="false"
              aria-labelledby={`${id}-t`}
              aria-describedby={`${id}-d`}
              disabled={!editable}
            />
          </form>
        )}
      </div>
      <Resultado estado={estado} />
      <dialog ref={dialogo} className="dialogo" role="alertdialog" aria-labelledby={`${id}-dt`}>
        <form action={enviar} className="dialogo-cuerpo">
          {ocultos("0")}
          <h2 id={`${id}-dt`}>{t.apagarTitulo(cadena)}</h2>
          <p>{t.apagarTexto}</p>
          <p className="sm muted">{t.apagarNota}</p>
          <div className="dialogo-pie">
            <button type="button" className="btn btn-secundario" onClick={() => dialogo.current?.close()} autoFocus>
              {t.cancelar}
            </button>
            <BotonEnviar className="btn btn-peligro">{t.apagar}</BotonEnviar>
          </div>
        </form>
      </dialog>
    </section>
  );
}
