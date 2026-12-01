import AsyncStorage from "@react-native-async-storage/async-storage";
import type { UnidadPeso } from "@app/shared";
import type { Tema } from "@app/ui-tokens";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { supabase } from "@/lib/supabase";
import type { EscalaTexto } from "@/tema/apariencia";
import { useSesion } from "./sesion";

export interface Preferencias {
  unidadPeso: UnidadPeso;
  tema: Tema;
  escala: EscalaTexto;
}

export interface DatosPerfil {
  nombre: string | null;
  apellido: string | null;
}

export const PREFERENCIAS_POR_DEFECTO: Preferencias = { unidadPeso: "kg", tema: "oscuro", escala: 1 };

const TEMA_DB = { oscuro: "oscuro", claro: "claro" } as const;
const ESCALAS: readonly EscalaTexto[] = [0.9, 1, 1.15, 1.3];

/** Normaliza una escala guardada (numeric de Postgres) a una de las 4 válidas. */
export function aEscala(valor: unknown): EscalaTexto {
  const n = Number(valor);
  return ESCALAS.find((e) => Math.abs(e - n) < 0.001) ?? 1;
}

interface EstadoPreferencias {
  preferencias: Preferencias;
  perfil: DatosPerfil;
  cambiar: (cambios: Partial<Preferencias>) => void;
}

const PreferenciasContexto = createContext<EstadoPreferencias>({
  preferencias: PREFERENCIAS_POR_DEFECTO,
  perfil: { nombre: null, apellido: null },
  cambiar: () => {},
});

const claveCache = (usuarioId: string) => `preferencias:${usuarioId}`;

/**
 * Design D3: se leen del perfil; cada cambio se aplica al instante, se guarda en caché local y
 * después en el perfil. Si no hay conexión, queda pendiente y se reintenta al volver a la app.
 */
export function PreferenciasProvider({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  const usuarioId = sesion?.user.id ?? null;
  const [preferencias, setPreferencias] = useState<Preferencias>(PREFERENCIAS_POR_DEFECTO);
  const [perfil, setPerfil] = useState<DatosPerfil>({ nombre: null, apellido: null });
  const pendiente = useRef<Preferencias | null>(null);

  const guardarRemoto = useCallback(
    async (p: Preferencias) => {
      if (!usuarioId) return;
      const { error } = await supabase
        .from("perfil")
        .update({ unidad_peso: p.unidadPeso, tema: TEMA_DB[p.tema], tamano_texto: p.escala })
        .eq("id", usuarioId);
      pendiente.current = error ? p : null;
    },
    [usuarioId],
  );

  useEffect(() => {
    if (!usuarioId) return;
    let activo = true;
    (async () => {
      const cache = await AsyncStorage.getItem(claveCache(usuarioId));
      if (cache && activo) setPreferencias(JSON.parse(cache) as Preferencias);
      const { data } = await supabase
        .from("perfil")
        .select("nombre, apellido, unidad_peso, tema, tamano_texto")
        .eq("id", usuarioId)
        .maybeSingle();
      if (!data || !activo) return;
      setPerfil({ nombre: data.nombre, apellido: data.apellido });
      if (!pendiente.current) {
        const remotas: Preferencias = { unidadPeso: data.unidad_peso, tema: data.tema, escala: aEscala(data.tamano_texto) };
        setPreferencias(remotas);
        await AsyncStorage.setItem(claveCache(usuarioId), JSON.stringify(remotas));
      }
    })();
    return () => {
      activo = false;
    };
  }, [usuarioId]);

  // Reintento de cambios pendientes al volver a la app.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active" && pendiente.current) void guardarRemoto(pendiente.current);
    });
    return () => sub.remove();
  }, [guardarRemoto]);

  const cambiar = useCallback(
    (cambios: Partial<Preferencias>) => {
      setPreferencias((actual) => {
        const nuevas = { ...actual, ...cambios };
        if (usuarioId) {
          void AsyncStorage.setItem(claveCache(usuarioId), JSON.stringify(nuevas));
          void guardarRemoto(nuevas);
        }
        return nuevas;
      });
    },
    [usuarioId, guardarRemoto],
  );

  // Sin sesión, valores por defecto (derivados, sin setState en efectos).
  const valor = useMemo(
    () =>
      usuarioId
        ? { preferencias, perfil, cambiar }
        : { preferencias: PREFERENCIAS_POR_DEFECTO, perfil: { nombre: null, apellido: null }, cambiar },
    [usuarioId, preferencias, perfil, cambiar],
  );
  return <PreferenciasContexto.Provider value={valor}>{children}</PreferenciasContexto.Provider>;
}

export const usePreferencias = () => useContext(PreferenciasContexto);
