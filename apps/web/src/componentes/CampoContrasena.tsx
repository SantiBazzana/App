"use client";

import { useState } from "react";
import { textos } from "@/i18n/es-AR";

/** Campo de contraseña con "Mostrar"/"Ocultar". */
export function CampoContrasena({
  id,
  etiqueta,
  valor,
  onCambio,
  autoComplete,
  error = false,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  autoComplete: "current-password" | "new-password";
  error?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="entrada" data-error={error}>
        <input id={id} type={visible ? "text" : "password"} autoComplete={autoComplete} value={valor} onChange={(e) => onCambio(e.target.value)} required />
        <button type="button" className="enlace-mini" onClick={() => setVisible((v) => !v)} aria-controls={id}>
          {visible ? textos.acceso.ocultar : textos.acceso.mostrar}
        </button>
      </div>
    </div>
  );
}
