import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { quitarEsteTelefono } from "@/lib/notificaciones";
import { supabase } from "@/lib/supabase";

/** Tiempo que se espera la sesión guardada antes de avisar que el servidor no responde. */
export const ESPERA_SESION_MS = 10_000;

interface EstadoSesion {
  sesion: Session | null;
  cargando: boolean;
  /**
   * La carga de la sesión guardada falló o no respondió a tiempo (servidor caído o URL equivocada).
   * Mientras tanto `cargando` sigue en true: no se saca al socio ni se inventa una sesión.
   */
  sinRespuesta: boolean;
  reintentar: () => void;
  cerrarSesion: () => Promise<void>;
}

const SesionContexto = createContext<EstadoSesion>({
  sesion: null,
  cargando: true,
  sinRespuesta: false,
  reintentar: () => {},
  cerrarSesion: async () => {},
});

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);
  const [sinRespuesta, setSinRespuesta] = useState(false);
  const activo = useRef(true);

  const cargar = useCallback(() => {
    const espera = setTimeout(() => {
      if (activo.current) setSinRespuesta(true);
    }, ESPERA_SESION_MS);
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!activo.current) return;
        setSesion(data.session);
        setSinRespuesta(false);
        setCargando(false);
      })
      .catch(() => {
        if (activo.current) setSinRespuesta(true);
      })
      .finally(() => clearTimeout(espera));
  }, []);

  useEffect(() => {
    activo.current = true;
    cargar();
    // Si la renovación falla (sesión vencida o revocada), llega SIGNED_OUT con null y las guardas
    // de navegación vuelven a la bienvenida (C-05, D5).
    const { data } = supabase.auth.onAuthStateChange((_evento, nueva) => setSesion(nueva));
    // La renovación automática corre solo con la app en primer plano (recomendación de Supabase para RN).
    const renovar = (estado: AppStateStatus | string | null | undefined) => {
      if (estado === "active") void supabase.auth.startAutoRefresh();
      else void supabase.auth.stopAutoRefresh();
    };
    renovar(AppState.currentState);
    const suscripcionApp = AppState.addEventListener("change", renovar);
    return () => {
      activo.current = false;
      data.subscription.unsubscribe();
      suscripcionApp.remove();
    };
  }, [cargar]);

  const reintentar = () => {
    setSinRespuesta(false);
    cargar();
  };

  const cerrarSesion = async () => {
    // C-43: este teléfono deja de recibir las push de la cuenta (antes de perder la sesión).
    await quitarEsteTelefono();
    await supabase.auth.signOut();
  };

  return (
    <SesionContexto.Provider value={{ sesion, cargando, sinRespuesta, reintentar, cerrarSesion }}>
      {children}
    </SesionContexto.Provider>
  );
}

export const useSesion = () => useContext(SesionContexto);
