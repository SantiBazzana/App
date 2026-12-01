import type { Session } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { supabase } from "@/lib/supabase";

interface EstadoSesion {
  sesion: Session | null;
  cargando: boolean;
  cerrarSesion: () => Promise<void>;
}

const SesionContexto = createContext<EstadoSesion>({ sesion: null, cargando: true, cerrarSesion: async () => {} });

export function SesionProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!activo) return;
      setSesion(data.session);
      setCargando(false);
    });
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
      activo = false;
      data.subscription.unsubscribe();
      suscripcionApp.remove();
    };
  }, []);

  const cerrarSesion = async () => {
    await supabase.auth.signOut();
  };

  return <SesionContexto.Provider value={{ sesion, cargando, cerrarSesion }}>{children}</SesionContexto.Provider>;
}

export const useSesion = () => useContext(SesionContexto);
