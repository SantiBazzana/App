"use client";

import { confirmaBaja, type ResumenBorrado } from "@app/shared";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { iniciarBorradoAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { BotonEnviar, Resultado } from "./FormularioAccion";

const t = textos.plataforma.borrado;
const INICIAL: EstadoAccion = { ok: null, mensaje: null };
const numero = new Intl.NumberFormat("es-AR");

/** Segundo paso de la baja (C-54, mockups 5 y 6): pide el identificador y muestra cuánto se borra. */
export function BorrarCadena({
  gimnasioId,
  cadena,
  slug,
  resumen,
}: {
  gimnasioId: string;
  cadena: string;
  slug: string;
  resumen: ResumenBorrado;
}) {
  const [estado, enviar] = useActionState(iniciarBorradoAccion, INICIAL);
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
          <div className="cantidades">
            {(["socios", "personal", "cuentas", "archivos"] as const).map((clave) => (
              <div key={clave}>
                <b>{numero.format(resumen[clave])}</b>
                <span>{t.cuentas[clave]}</span>
              </div>
            ))}
          </div>
          <div className="nota nota-error">
            <div>
              <b>{t.sinVuelta}</b>
              {resumen.conOtraCadena > 0 ? t.conservan(resumen.conOtraCadena) : t.quedaSolo}
            </div>
          </div>
          <div className="campo-p">
            <label htmlFor={`${id}-slug`}>
              {textos.plataforma.baja.confirmar} <b className="mono">{slug}</b>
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
            {mal ? <span className="error-campo">{textos.plataforma.baja.noCoincide}</span> : null}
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
