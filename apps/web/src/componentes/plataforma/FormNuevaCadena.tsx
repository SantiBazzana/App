"use client";

import { slugSchema, sugerirSlug } from "@app/shared";
import Link from "next/link";
import { useActionState, useState } from "react";
import { crearCadenaAccion, type EstadoAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import { BotonEnviar } from "./FormularioAccion";

const t = textos.plataforma.nueva;

export interface OpcionPlan {
  id: string;
  texto: string;
}

/** Alta de una cadena (mockup 2): el identificador se sugiere del nombre hasta que lo editen. */
export function FormNuevaCadena({ planes }: { planes: OpcionPlan[] }) {
  const [estado, enviar] = useActionState<EstadoAccion, FormData>(crearCadenaAccion, { ok: null, mensaje: null });
  const [nombre, setNombre] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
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
      <div className="campo-p">
        <label htmlFor="n-plan">{t.plan}</label>
        <select className="control" id="n-plan" name="planId" defaultValue={planes[0]?.id}>
          {planes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.texto}
            </option>
          ))}
        </select>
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
