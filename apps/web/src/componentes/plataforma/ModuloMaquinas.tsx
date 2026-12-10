"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { cambiarModuloMaquinasAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { BotonEnviar, Resultado } from "./FormularioAccion";

const t = textos.plataforma.modulos;
const INICIAL: EstadoAccion = { ok: null, mensaje: null };

/**
 * Tarjeta Módulos del detalle de una cadena (C-38, mockup 7, design D7). Encender es directo; apagar
 * pide confirmación en un diálogo porque los QR impresos dejan de funcionar.
 */
export function ModuloMaquinas({ gimnasioId, cadena, activo }: { gimnasioId: string; cadena: string; activo: boolean }) {
  const [estado, enviar] = useActionState(cambiarModuloMaquinasAccion, INICIAL);
  const dialogo = useRef<HTMLDialogElement>(null);
  const tituloId = useId();
  const textoId = useId();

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
    <section className="caja caja-angosta separada" aria-labelledby={`${tituloId}-modulos`}>
      <h2 id={`${tituloId}-modulos`}>{t.titulo}</h2>
      <p className="muted sm">{t.bajada}</p>
      <div className="interruptor">
        <div>
          <b id={`${tituloId}-maquinas`}>{t.maquinas}</b>
          <p className="sm muted" id={textoId}>
            {t.maquinasTexto}
          </p>
        </div>
        {activo ? (
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked="true"
            aria-labelledby={`${tituloId}-maquinas`}
            aria-describedby={textoId}
            onClick={() => dialogo.current?.showModal()}
          />
        ) : (
          <form action={enviar}>
            {ocultos("1")}
            <SwitchEnviar etiqueta={`${tituloId}-maquinas`} descripcion={textoId} />
          </form>
        )}
      </div>
      <Resultado estado={estado} />
      <dialog ref={dialogo} className="dialogo" role="alertdialog" aria-labelledby={tituloId}>
        <form action={enviar} className="dialogo-cuerpo">
          {ocultos("0")}
          <h2 id={tituloId}>{t.apagarTitulo(cadena)}</h2>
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

function SwitchEnviar({ etiqueta, descripcion }: { etiqueta: string; descripcion: string }) {
  return (
    <button type="submit" className="switch" role="switch" aria-checked="false" aria-labelledby={etiqueta} aria-describedby={descripcion} />
  );
}
