"use client";

import { confirmaBaja } from "@app/shared";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { darDeBajaCadenaAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { BotonEnviar, Resultado } from "./FormularioAccion";

const t = textos.plataforma.baja;
const INICIAL: EstadoAccion = { ok: null, mensaje: null };

/** Zona de peligro del detalle (C-44, mockups 3 y 4): la baja pide escribir el identificador de la cadena. */
export function ZonaBaja({
  gimnasioId,
  cadena,
  slug,
  socios,
  fin,
}: {
  gimnasioId: string;
  cadena: string;
  slug: string;
  socios: number;
  /** Último día si se da de baja hoy, ya formateado. */
  fin: string;
}) {
  const [estado, enviar] = useActionState(darDeBajaCadenaAccion, INICIAL);
  const [escrito, setEscrito] = useState("");
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  const coincide = confirmaBaja(slug, escrito);
  const mal = escrito !== "" && !coincide;

  useEffect(() => {
    if (estado.ok !== null) dialogo.current?.close();
  }, [estado]);

  return (
    <>
      <section className="zona-peligro separada" aria-labelledby={`${id}-t`}>
        <div>
          <h3 id={`${id}-t`}>{t.titulo}</h3>
          <p className="sm muted">{t.texto}</p>
        </div>
        <button type="button" className="btn btn-peligro" onClick={() => dialogo.current?.showModal()}>
          {t.boton}
        </button>
      </section>
      <Resultado estado={estado} />
      <dialog ref={dialogo} className="dialogo" role="alertdialog" aria-labelledby={`${id}-dt`}>
        <form action={enviar} className="dialogo-cuerpo" noValidate>
          <input type="hidden" name="gimnasioId" value={gimnasioId} />
          <h2 id={`${id}-dt`}>{t.dialogo(cadena)}</h2>
          <div className="nota nota-aviso">
            <div>
              <b>{t.quePasa}</b>
              <ul className="lista-chica">
                <li>{t.pasaLectura(socios)}</li>
                <li>{t.pasaAviso(fin)}</li>
                <li>{t.pasaDespues}</li>
              </ul>
            </div>
          </div>
          <div className="campo-p">
            <label htmlFor={`${id}-slug`}>
              {t.confirmar} <b className="mono">{slug}</b>
            </label>
            <input
              className="control mono"
              id={`${id}-slug`}
              name="confirmacion"
              value={escrito}
              onChange={(e) => setEscrito(e.target.value)}
              aria-invalid={mal}
              autoComplete="off"
              spellCheck={false}
            />
            {mal ? <span className="error-campo">{t.noCoincide}</span> : null}
          </div>
          <div className="dialogo-pie">
            <button type="button" className="btn btn-secundario" onClick={() => dialogo.current?.close()} autoFocus>
              {textos.plataforma.cancelar}
            </button>
            <BotonEnviar className="btn btn-peligro" disabled={!coincide}>
              {t.confirmarBoton}
            </BotonEnviar>
          </div>
        </form>
      </dialog>
    </>
  );
}
