import { useEffect, useState } from "react";
import { fuentesDelSistema, hayRed } from "@/offline/red";

/** Si el teléfono tiene red, para avisar y deshabilitar lo que la necesita (C-23, D8). */
export function useHayRed(): boolean {
  const [conectado, setConectado] = useState(true);
  useEffect(() => {
    let vivo = true;
    void hayRed().then((r) => {
      if (vivo) setConectado(r);
    });
    const dejar = fuentesDelSistema.escucharRed((r) => setConectado(r));
    return () => {
      vivo = false;
      dejar();
    };
  }, []);
  return conectado;
}
