import type { MisProfesionales } from "@app/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { t } from "@/i18n/t";
import { listarProfesionales, type Resultado } from "@/lib/profesionales";

/** Invitaciones y accesos de la persona en la cadena; se releen cada vez que la pantalla vuelve al frente (C-33). */
export function useProfesionales(gimnasioId: string | null) {
  const [resultado, setResultado] = useState<Resultado<MisProfesionales> | null>(null);

  const recargar = useCallback(async () => {
    if (!gimnasioId) return;
    setResultado(
      await listarProfesionales(gimnasioId).catch(
        () => ({ ok: false, mensaje: t("profesionales.sinConexion") }) as const,
      ),
    );
  }, [gimnasioId]);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  return { resultado, recargar };
}
