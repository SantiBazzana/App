import type { MarcaDeMail } from "@app/shared";
import type { ReactNode } from "react";
import { estiloDeMarca } from "@/lib/panel/marca";

/** Tarjeta de las páginas del tutor, con la marca de la cadena cuando el enlace es válido. */
export function Marco({ marca, children }: { marca?: MarcaDeMail; children: ReactNode }) {
  return (
    <div className="tarjeta" style={marca ? estiloDeMarca(marca.colorAcento, "oscuro") : undefined}>
      {marca ? <span className="tutor-gimnasio">{marca.nombreApp ?? marca.nombreCadena}</span> : null}
      {children}
    </div>
  );
}
