import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { t } from "@/i18n/t";
import { listarEnlaces, type ResultadoLista } from "@/lib/enlaces";

/** Los enlaces de la persona en la cadena; se releen cada vez que la pantalla vuelve al frente (C-31). */
export function useEnlaces(gimnasioId: string | null) {
  const [resultado, setResultado] = useState<ResultadoLista | null>(null);

  const recargar = useCallback(async () => {
    if (!gimnasioId) return;
    // El perfil también los cuenta: un fallo acá nunca puede romper la pantalla.
    setResultado(await listarEnlaces(gimnasioId).catch(() => ({ ok: false, mensaje: t("compartir.sinConexion") }) as const));
  }, [gimnasioId]);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  return { resultado, recargar };
}
