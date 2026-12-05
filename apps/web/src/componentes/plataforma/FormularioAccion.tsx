"use client";

import { useActionState, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { EstadoAccion } from "@/app/(plataforma)/plataforma/acciones";

type Accion = (estado: EstadoAccion, datos: FormData) => Promise<EstadoAccion>;

const INICIAL: EstadoAccion = { ok: null, mensaje: null };

/** Formulario de una Server Action de plataforma, con confirmación opcional y el resultado a la vista. */
export function FormularioAccion({
  accion,
  children,
  className,
  confirmar,
  ocultos = {},
}: {
  accion: Accion;
  children: ReactNode;
  className?: string;
  confirmar?: string;
  ocultos?: Readonly<Record<string, string>>;
}) {
  const [estado, enviar] = useActionState(accion, INICIAL);
  const alEnviar = (e: FormEvent<HTMLFormElement>) => {
    if (confirmar && !window.confirm(confirmar)) e.preventDefault();
  };
  return (
    <form action={enviar} onSubmit={alEnviar} className={className} noValidate>
      {Object.entries(ocultos).map(([nombre, valor]) => (
        <input key={nombre} type="hidden" name={nombre} value={valor} />
      ))}
      {children}
      <Resultado estado={estado} />
    </form>
  );
}

export function Resultado({ estado }: { estado: EstadoAccion }) {
  if (!estado.mensaje) return null;
  return (
    <div className={estado.ok ? "nota nota-ok" : "nota nota-error"} role={estado.ok ? "status" : "alert"}>
      <span aria-hidden="true">{estado.ok ? "✓" : "!"}</span>
      <span>{estado.mensaje}</span>
    </div>
  );
}

/** Botón de envío que se deshabilita mientras la acción corre. */
export function BotonEnviar({
  children,
  enviando,
  className = "btn btn-primario",
  disabled = false,
  title,
}: {
  children: ReactNode;
  enviando?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={disabled || pending} aria-busy={pending} title={title}>
      {pending && enviando ? enviando : children}
    </button>
  );
}
