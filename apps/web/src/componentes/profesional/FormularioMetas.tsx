"use client";

import { etiquetas, OBJETIVOS, type Objetivo } from "@app/shared";
import { useActionState, useState } from "react";
import { deficitAccion, guardarMetasAccion } from "@/app/profesional/acciones";
import { textos } from "@/i18n/es-AR";
import type { EstadoDeAccion } from "@/lib/profesional/estado";

const t = textos.profesional;
const INICIAL: EstadoDeAccion = { resultado: null };

export interface ValoresDeMeta {
  kcal: number;
  proteinasG: number;
  carbohidratosG: number;
  grasasG: number;
  aguaMl: number | null;
}

function Mensaje({ estado }: { estado: EstadoDeAccion }) {
  if (estado.resultado === "ERROR") {
    return (
      <div className="aviso aviso-error" role="alert">
        {t.errores[estado.codigo] ?? t.errores.DESCONOCIDO}
      </div>
    );
  }
  return estado.resultado === "OK" ? (
    <p role="status" className="texto-tenue">
      {t.metasGuardadas}
    </p>
  ) : null;
}

function Campos({
  prefijo,
  titulo,
  valores,
}: {
  prefijo: string;
  titulo: string;
  valores: ValoresDeMeta | null;
}) {
  const campo = (nombre: keyof ValoresDeMeta, etiqueta: string) => (
    <div className="campo">
      <label htmlFor={`${prefijo}_${nombre}`}>{etiqueta}</label>
      <div className="entrada">
        <input
          id={`${prefijo}_${nombre}`}
          name={`${prefijo}_${nombre}`}
          inputMode="decimal"
          defaultValue={valores?.[nombre] ?? ""}
          required={nombre !== "aguaMl"}
        />
      </div>
    </div>
  );
  return (
    <fieldset className="compartido-tarjeta">
      <legend>{titulo}</legend>
      {campo("kcal", t.kcal)}
      {campo("proteinasG", t.proteinas)}
      {campo("carbohidratosG", t.carbohidratos)}
      {campo("grasasG", t.grasas)}
      {campo("aguaMl", t.agua)}
    </fieldset>
  );
}

/** Mockup 15: el profesional con permiso carga las metas de la persona (origen `profesional`). */
export function FormularioMetas({
  version,
  accesoId,
  objetivo,
  todos,
  entreno,
  descanso,
}: {
  /** Cambia cuando cambian las metas vigentes: renueva los campos sin perder el mensaje. */
  version: string;
  accesoId: string;
  objetivo: Objetivo;
  todos: ValoresDeMeta | null;
  entreno: ValoresDeMeta | null;
  descanso: ValoresDeMeta | null;
}) {
  const [estado, enviar, enviando] = useActionState(guardarMetasAccion, INICIAL);
  const [distintos, setDistintos] = useState(Boolean(entreno && descanso));
  return (
    <form action={enviar} className="compartido-tarjeta">
      <input type="hidden" name="accesoId" value={accesoId} />
      <div className="campo" key={`objetivo-${version}`}>
        <label htmlFor="objetivo">{t.objetivo}</label>
        <div className="entrada">
          <select id="objetivo" name="objetivo" defaultValue={objetivo}>
            {OBJETIVOS.map((o) => (
              <option key={o} value={o}>
                {etiquetas.objetivo[o]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label>
        <input
          type="checkbox"
          name="distintos"
          checked={distintos}
          onChange={(e) => setDistintos(e.target.checked)}
        />{" "}
        {t.diasDistintos}
      </label>
      {distintos ? (
        <div className="compartido-columnas" key={`distintos-${version}`}>
          <Campos prefijo="entreno" titulo={t.diasDeEntreno} valores={entreno ?? todos} />
          <Campos prefijo="descanso" titulo={t.diasDeDescanso} valores={descanso ?? todos} />
        </div>
      ) : (
        <Campos key={`todos-${version}`} prefijo="todos" titulo={t.todosLosDias} valores={todos ?? entreno} />
      )}
      <Mensaje estado={estado} />
      <button
        className="boton boton-primario"
        type="submit"
        disabled={enviando}
        aria-busy={enviando}
      >
        {enviando ? t.guardando : t.guardarMetas}
      </button>
      <p className="texto-tenue">{t.avisoMetas}</p>
    </form>
  );
}

/** Mockup 15: solo para una persona menor de 18; la decisión es del profesional, no del tutor. */
export function HabilitarDeficit({
  accesoId,
  habilitado,
}: {
  accesoId: string;
  habilitado: boolean;
}) {
  const [estado, enviar, enviando] = useActionState(deficitAccion, INICIAL);
  return (
    <form action={enviar} className="compartido-tarjeta">
      <h3>{t.menorTitulo}</h3>
      <p className="texto-tenue">{t.menorTexto}</p>
      {habilitado ? <p role="status">{t.deficitHabilitado}</p> : null}
      <input type="hidden" name="accesoId" value={accesoId} />
      <input type="hidden" name="habilitar" value={habilitado ? "no" : "si"} />
      <Mensaje estado={estado.resultado === "OK" ? { resultado: null } : estado} />
      <button className="boton" type="submit" disabled={enviando}>
        {habilitado ? t.quitarDeficit : t.habilitarDeficit}
      </button>
    </form>
  );
}
