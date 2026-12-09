"use client";

import type { Tema } from "@app/ui-tokens";
import { useEffect, useLayoutEffect } from "react";
import { recordarCadena } from "@/app/(panel)/panel/acciones";

/**
 * Tema de la persona en el panel (design D6). Los tokens claros cuelgan de `:root[data-theme="light"]`
 * (lo lee también el generador de tokens), así que el atributo va en <html> y se saca al salir.
 */
export function TemaDelPanel({ tema }: { tema: Tema }) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    if (tema === "claro") html.setAttribute("data-theme", "light");
    else html.removeAttribute("data-theme");
    return () => html.removeAttribute("data-theme");
  }, [tema]);
  return null;
}

/** Guarda la cadena abierta para la próxima entrada a /panel (design D5). Nunca da acceso. */
export function RecordarCadena({ slug }: { slug: string }) {
  useEffect(() => {
    void recordarCadena(slug);
  }, [slug]);
  return null;
}
