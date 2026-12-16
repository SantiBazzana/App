import type { MiDieta, MiNutricionista } from "@app/shared";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useOffline } from "@/estado/offline";
import { traerMiDieta, traerMiNutricionista } from "@/lib/nutricionista";
import { dietaGuardada, guardarDietaLocal } from "@/offline/dieta-local";

/** Mi vínculo con el nutricionista; se relee cada vez que la pantalla vuelve al frente. */
export function useMiNutricionista() {
  const { cadena } = useCadenaDeLaApp();
  const gimnasioId = cadena?.id ?? null;
  const [estado, setEstado] = useState<{ cargando: boolean; datos: MiNutricionista | null }>({ cargando: true, datos: null });

  const recargar = useCallback(async () => {
    if (!gimnasioId) return;
    setEstado({ cargando: false, datos: await traerMiNutricionista(gimnasioId) });
  }, [gimnasioId]);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  return { ...estado, recargar };
}

/**
 * La dieta publicada. Con conexión se lee de la base y se guarda una copia; sin conexión se muestra
 * esa copia con la fecha en que se bajó (D13).
 */
export function useMiDieta() {
  const { cadena } = useCadenaDeLaApp();
  const offline = useOffline();
  // El contexto sin conexión se guarda en una referencia: se relee cuando aparece o cambia de persona.
  const ctxActual = useRef(offline?.ctx ?? null);
  useEffect(() => {
    ctxActual.current = offline?.ctx ?? null;
  });
  const persona = offline?.ctx.usuarioId ?? null;
  const gimnasioId = cadena?.id ?? null;
  const [estado, setEstado] = useState<{ cargando: boolean; datos: MiDieta | null; copiaDel: string | null }>({
    cargando: true,
    datos: null,
    copiaDel: null,
  });

  const recargar = useCallback(async () => {
    if (!gimnasioId) return;
    const ctx = persona ? ctxActual.current : null;
    const remota = await traerMiDieta(gimnasioId);
    if (remota) {
      setEstado({ cargando: false, datos: remota, copiaDel: null });
      // La copia es un extra: si el almacenamiento falla, la dieta se ve igual.
      if (ctx) await guardarDietaLocal(ctx, remota).catch(() => undefined);
      return;
    }
    const copia = ctx ? await dietaGuardada(ctx).catch(() => null) : null;
    setEstado({ cargando: false, datos: copia?.dieta ?? null, copiaDel: copia?.actualizadaEn ?? null });
  }, [gimnasioId, persona]);

  useFocusEffect(
    useCallback(() => {
      void recargar();
    }, [recargar]),
  );

  return { ...estado, recargar };
}
