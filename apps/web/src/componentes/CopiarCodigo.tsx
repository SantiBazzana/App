"use client";

import { useState } from "react";
import { textos } from "@/i18n/es-AR";

/** Código grande con el botón "Copiar" (landing de invitación, mockup 9). */
export function CopiarCodigo({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="copybox">
      <b aria-label={codigo.split("").join(" ")}>{codigo}</b>
      <button
        type="button"
        className="boton boton-secundario"
        onClick={() => {
          void navigator.clipboard?.writeText(codigo).then(() => setCopiado(true));
        }}
      >
        {copiado ? textos.invitacion.copiado : textos.invitacion.copiar}
      </button>
    </div>
  );
}
