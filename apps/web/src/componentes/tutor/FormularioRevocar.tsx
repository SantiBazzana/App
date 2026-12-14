"use client";

import { useActionState } from "react";
import { revocarAccion } from "@/app/autorizar/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoRevocacion } from "@/lib/tutor/estado";
import { Aviso } from "./Aviso";

const t = textos.tutor;
const INICIAL: EstadoRevocacion = { resultado: null };

/** Mockup 11: el tutor revoca desde el enlace del mail de confirmación. */
export function FormularioRevocar({ token, nombre }: { token: string; nombre: string }) {
  const [estado, enviar, enviando] = useActionState(revocarAccion, INICIAL);
  if (estado.resultado === "REVOCADA") return <Aviso titulo={t.revocadaTitulo} texto={t.revocadaTexto} />;
  if (estado.resultado === "ENLACE_INVALIDO") return <Aviso titulo={t.invalidoTitulo} texto={t.invalidoTexto} />;
  return (
    <form action={enviar} className="tutor-formulario">
      <h1>{t.revocarTitulo}</h1>
      <p className="texto-tenue">{t.revocarTexto(nombre)}</p>
      <input type="hidden" name="token" value={token} />
      {estado.resultado === "ERROR" ? (
        <div className="aviso aviso-error" role="alert">
          {t.error}
        </div>
      ) : null}
      <button type="submit" className="boton boton-peligro" disabled={enviando}>
        {enviando ? t.revocando : t.revocar}
      </button>
    </form>
  );
}
