"use client";

import { TEXTO_AUTORIZACION_TUTOR, VINCULOS_TUTOR } from "@app/shared";
import Link from "next/link";
import { useActionState, useState } from "react";
import { responderAccion } from "@/app/autorizar/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoRespuesta } from "@/lib/tutor/estado";
import { Aviso } from "./Aviso";

const t = textos.tutor;
const INICIAL: EstadoRespuesta = { resultado: null };

/** Mockup 8 (formulario) y 9 (confirmación). `nombre` es el del menor. */
export function FormularioTutor({ token, nombre, titulo }: { token: string; nombre: string; titulo: string }) {
  const [estado, enviar, enviando] = useActionState(responderAccion, INICIAL);
  const [declara, setDeclara] = useState(false);

  if (estado.resultado === "RECHAZADO") return <Aviso titulo={t.rechazadoTitulo} texto={t.rechazadoTexto} />;
  if (estado.resultado === "ENLACE_INVALIDO") return <Aviso titulo={t.invalidoTitulo} texto={t.invalidoTexto} />;
  if (estado.resultado === "AUTORIZADO") {
    return (
      <>
        <Aviso titulo={t.listoTitulo} texto={estado.mailEnviado ? t.listoTexto : t.listoSinMail} />
        {estado.urlRevocar ? (
          <a className="tutor-enlace" href={estado.urlRevocar}>
            {estado.urlRevocar}
          </a>
        ) : null}
      </>
    );
  }

  const error =
    estado.resultado === "FALTA_DECLARACION"
      ? t.faltaDeclaracion
      : estado.resultado === "DATOS_INVALIDOS"
        ? t.datosInvalidos
        : estado.resultado === "ERROR"
          ? t.error
          : null;

  return (
    <form action={enviar} className="tutor-formulario" noValidate>
      <h1>{titulo}</h1>
      <div className="tutor-texto">
        {TEXTO_AUTORIZACION_TUTOR.parrafos(nombre).map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <input type="hidden" name="token" value={token} />
      <div className="campo">
        <label htmlFor="tutor-nombre">{t.nombre}</label>
        <div className="entrada" data-error={estado.resultado === "DATOS_INVALIDOS"}>
          <input id="tutor-nombre" name="nombre" autoComplete="name" maxLength={120} defaultValue={estado.nombre ?? ""} />
        </div>
      </div>
      <div className="campo">
        <label htmlFor="tutor-vinculo">{t.vinculo}</label>
        <div className="entrada">
          <select id="tutor-vinculo" name="vinculo" defaultValue={estado.vinculo ?? VINCULOS_TUTOR[0]} key={estado.vinculo}>
            {VINCULOS_TUTOR.map((v) => (
              <option key={v} value={v}>
                {t.vinculos[v]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="declaracion">
        <input type="checkbox" name="declara" checked={declara} onChange={(e) => setDeclara(e.target.checked)} />
        <span>
          {t.declaro(nombre)}
          <Link href="/privacidad" target="_blank">
            {t.politica}
          </Link>
          .
        </span>
      </label>
      {error ? (
        <div className="aviso aviso-error" role="alert">
          {error}
        </div>
      ) : null}
      <button type="submit" name="decision" value="si" className="boton boton-primario" disabled={!declara || enviando}>
        {enviando ? t.autorizando : t.autorizar}
      </button>
      <button type="submit" name="decision" value="no" className="enlace" disabled={enviando}>
        {t.noAutorizo}
      </button>
    </form>
  );
}
