"use client";

import { ANALISIS_IA_POR_SOCIO_DIA, slugSchema, sugerirSlug } from "@app/shared";
import Link from "next/link";
import { useActionState, useState } from "react";
import { crearCadenaAccion, type EstadoAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import { conVariables } from "@/lib/plataforma/formato";
import { BotonEnviar } from "./FormularioAccion";

const t = textos.plataforma.nueva;

/** Alta de una cadena (mockup 2): el identificador se sugiere del nombre hasta que lo editen. */
export function FormNuevaCadena() {
  const [estado, enviar] = useActionState<EstadoAccion, FormData>(crearCadenaAccion, { ok: null, mensaje: null });
  const [nombre, setNombre] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
  const [ia, setIa] = useState(false);
  const slugVisible = slugTocado ? slug : sugerirSlug(nombre);
  const slugMal = slugVisible !== "" && !slugSchema.safeParse(slugVisible).success;
  const errorSlug = slugMal ? textos.plataforma.errores.SLUG_INVALIDO : estado.ok === false ? estado.mensaje : null;

  return (
    <form className="form" action={enviar} noValidate>
      <div className="campo-p">
        <label htmlFor="n-nombre">{t.nombre}</label>
        <input className="control" id="n-nombre" name="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} required />
      </div>
      <div className="campo-p">
        <label htmlFor="n-slug">{t.slug}</label>
        <div className="con-prefijo" data-error={errorSlug !== null}>
          <span>{t.slugPrefijo}</span>
          <input
            className="control mono"
            id="n-slug"
            name="slug"
            value={slugVisible}
            onChange={(e) => {
              setSlugTocado(true);
              setSlug(e.target.value.toLowerCase());
            }}
            aria-invalid={errorSlug !== null}
            aria-describedby="n-slug-ayuda"
            maxLength={60}
            required
          />
        </div>
        {errorSlug ? (
          <span className="error-campo" role="alert">
            {errorSlug}
          </span>
        ) : null}
        <span className="ayuda" id="n-slug-ayuda">
          {t.slugAyuda}
        </span>
      </div>
      <div className="interruptor">
        <div>
          <b id="n-ia-t">{t.ia}</b>
          <p className="xs muted">{conVariables(t.iaTexto, { tope: ANALISIS_IA_POR_SOCIO_DIA })}</p>
        </div>
        <input type="hidden" name="ia" value={ia ? "1" : "0"} />
        <button type="button" className="switch" role="switch" aria-checked={ia} aria-labelledby="n-ia-t" onClick={() => setIa(!ia)} />
      </div>
      <div className="grupo-botones">
        <BotonEnviar enviando={t.creando} disabled={!nombre.trim() || !slugVisible || slugMal}>
          {t.crear}
        </BotonEnviar>
        <Link className="btn btn-secundario" href="/plataforma">
          {textos.plataforma.cancelar}
        </Link>
      </div>
    </form>
  );
}
