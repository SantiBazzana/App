"use client";

import { EQUIPAMIENTOS, etiquetas, MUSCULOS, TIPOS_EJERCICIO } from "@app/shared";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { guardarEjercicioGlobalAccion } from "@/app/(plataforma)/plataforma/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoAccion } from "@/lib/invitaciones/estado";
import { Resultado } from "./FormularioAccion";

const t = textos.plataforma.ejercicios;

export interface DatosEjercicio {
  id: string | null;
  nombre: string;
  equipamiento: string;
  tipo: string;
  musculoPrimario: string;
  musculosSecundarios: string[];
  instrucciones: string;
  erroresComunes: string;
}

/** Alta y edición de un ejercicio global (C-44, mockup 7). */
export function FormEjercicio({ datos }: { datos: DatosEjercicio }) {
  const [estado, enviar, pendiente] = useActionState<EstadoAccion, FormData>(guardarEjercicioGlobalAccion, { ok: null, mensaje: null });
  const [primario, setPrimario] = useState(datos.musculoPrimario);
  const [secundarios, setSecundarios] = useState<string[]>(datos.musculosSecundarios);
  const alternar = (m: string) => setSecundarios((s) => (s.includes(m) ? s.filter((x) => x !== m) : [...s, m]));
  const posibles = MUSCULOS.filter((m) => m !== primario);

  return (
    <div className="caja caja-ancha">
      <form
        className="form"
        noValidate
        onSubmit={(e) => {
          // Sin `action`, React no vacía el formulario cuando la acción falla: no se pierde lo escrito.
          e.preventDefault();
          const datos = new FormData(e.currentTarget);
          startTransition(() => enviar(datos));
        }}
      >
        {datos.id ? <input type="hidden" name="id" value={datos.id} /> : null}
        <div className="campo-p">
          <label htmlFor="e-nombre">{t.nombre}</label>
          <input className="control" id="e-nombre" name="nombre" defaultValue={datos.nombre} maxLength={80} required />
        </div>
        <div className="form form-2">
          <div className="campo-p">
            <label htmlFor="e-equipamiento">{t.equipamiento}</label>
            <select className="control" id="e-equipamiento" name="equipamiento" defaultValue={datos.equipamiento}>
              {EQUIPAMIENTOS.map((e) => (
                <option key={e} value={e}>
                  {etiquetas.equipamiento[e]}
                </option>
              ))}
            </select>
          </div>
          <div className="campo-p">
            <label htmlFor="e-tipo">{t.tipo}</label>
            <select className="control" id="e-tipo" name="tipo" defaultValue={datos.tipo}>
              {TIPOS_EJERCICIO.map((x) => (
                <option key={x} value={x}>
                  {etiquetas.tipoEjercicio[x]}
                </option>
              ))}
            </select>
            {datos.id ? <span className="ayuda">{t.tipoAyuda}</span> : null}
          </div>
        </div>
        <div className="form form-2">
          <div className="campo-p">
            <label htmlFor="e-primario">{t.primario}</label>
            <select
              className="control"
              id="e-primario"
              name="musculoPrimario"
              value={primario}
              onChange={(e) => {
                setPrimario(e.target.value);
                setSecundarios((s) => s.filter((m) => m !== e.target.value));
              }}
            >
              {MUSCULOS.map((m) => (
                <option key={m} value={m}>
                  {etiquetas.musculo[m]}
                </option>
              ))}
            </select>
          </div>
          <div className="campo-p" role="group" aria-labelledby="e-secundarios">
            <span className="etiqueta" id="e-secundarios">
              {t.secundarios}
            </span>
            <div className="chips">
              {posibles.map((m) => (
                <button key={m} type="button" className="chip" aria-pressed={secundarios.includes(m)} onClick={() => alternar(m)}>
                  {etiquetas.musculo[m]}
                </button>
              ))}
            </div>
            {secundarios.map((m) => (
              <input key={m} type="hidden" name="musculosSecundarios" value={m} />
            ))}
          </div>
        </div>
        <div className="campo-p">
          <label htmlFor="e-instrucciones">{t.instrucciones}</label>
          <textarea className="control" id="e-instrucciones" name="instrucciones" rows={3} maxLength={4000} defaultValue={datos.instrucciones} />
        </div>
        <div className="campo-p">
          <label htmlFor="e-errores">{t.errores}</label>
          <textarea className="control" id="e-errores" name="erroresComunes" rows={3} maxLength={4000} defaultValue={datos.erroresComunes} />
        </div>
        <p className="xs muted">{t.sinImagen}</p>
        <Resultado estado={estado} />
        <div className="grupo-botones">
          <button className="btn btn-primario" type="submit" disabled={pendiente} aria-busy={pendiente}>
            {pendiente ? textos.plataforma.catalogo.guardando : textos.plataforma.catalogo.guardar}
          </button>
          <Link className="btn btn-secundario" href="/plataforma/ejercicios">
            {textos.plataforma.cancelar}
          </Link>
        </div>
      </form>
    </div>
  );
}
