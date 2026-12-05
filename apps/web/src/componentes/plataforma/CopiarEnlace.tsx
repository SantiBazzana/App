"use client";

import { useState } from "react";
import { textos } from "@/i18n/es-AR";

/** "Copiar enlace" de una invitación (mockup 5). */
export function CopiarEnlace({ url }: { url: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secundario"
      onClick={() => {
        void navigator.clipboard?.writeText(url).then(() => setCopiado(true));
      }}
    >
      {copiado ? textos.plataforma.invitaciones.enlaceCopiado : textos.plataforma.invitaciones.copiarEnlace}
    </button>
  );
}
