import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Rol } from "@app/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { elegirCadenaActiva } from "./elegir-cadena";
import { useSesion } from "./sesion";

export interface Cadena {
  id: string;
  nombre: string;
  colorAcento: string | null;
  roles: Rol[];
  /** Sedes habituales del socio en esta cadena (o, sin rol socio, sus sedes de trabajo). */
  sedes: { id: string; nombre: string }[];
}

interface EstadoCadena {
  cadenas: Cadena[];
  activa: Cadena | null;
  cargando: boolean;
  elegir: (id: string) => Promise<void>;
  recargar: () => Promise<void>;
}

const CLAVE_ULTIMA = "cadena-activa:ultima";

const CadenaContexto = createContext<EstadoCadena>({
  cadenas: [],
  activa: null,
  cargando: true,
  elegir: async () => {},
  recargar: async () => {},
});

type FilaMembresia = {
  rol: Rol;
  gimnasio: { id: string; nombre: string; nombre_app: string | null; color_acento: string | null } | null;
  membresia_sede: { baja_en: string | null; sede: { id: string; nombre: string } | null }[];
};

/** Agrupa las membresías activas del usuario por cadena (RLS: solo las propias). */
export function agruparCadenas(filas: readonly FilaMembresia[]): Cadena[] {
  const porId = new Map<string, Cadena & { sedesSocio: Map<string, string>; sedesOtras: Map<string, string> }>();
  for (const f of filas) {
    if (!f.gimnasio) continue;
    let c = porId.get(f.gimnasio.id);
    if (!c) {
      c = {
        id: f.gimnasio.id,
        nombre: f.gimnasio.nombre_app ?? f.gimnasio.nombre,
        colorAcento: f.gimnasio.color_acento,
        roles: [],
        sedes: [],
        sedesSocio: new Map(),
        sedesOtras: new Map(),
      };
      porId.set(f.gimnasio.id, c);
    }
    c.roles.push(f.rol);
    for (const ms of f.membresia_sede) {
      if (ms.baja_en || !ms.sede) continue;
      (f.rol === "socio" ? c.sedesSocio : c.sedesOtras).set(ms.sede.id, ms.sede.nombre);
    }
  }
  return [...porId.values()].map(({ sedesSocio, sedesOtras, ...c }) => {
    const fuente = sedesSocio.size > 0 || c.roles.includes("socio") ? sedesSocio : sedesOtras;
    return {
      ...c,
      sedes: [...fuente].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR")),
    };
  });
}

async function cargarCadenas(usuarioId: string): Promise<{ lista: Cadena[]; activa: string | null }> {
  const { data } = await supabase
    .from("membresia")
    .select("rol, gimnasio:gimnasio_id(id, nombre, nombre_app, color_acento), membresia_sede(baja_en, sede:sede_id(id, nombre))")
    .eq("usuario_id", usuarioId)
    .eq("estado", "activa");
  const lista = agruparCadenas((data ?? []) as unknown as FilaMembresia[]);
  const ultima = await AsyncStorage.getItem(CLAVE_ULTIMA);
  return { lista, activa: elegirCadenaActiva(lista, ultima) };
}

export function CadenaActivaProvider({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  const usuarioId = sesion?.user.id ?? null;
  const [cadenas, setCadenas] = useState<Cadena[]>([]);
  const [activaId, setActivaId] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    if (!usuarioId) return;
    const { lista, activa } = await cargarCadenas(usuarioId);
    setCadenas(lista);
    setActivaId(activa);
    setCargando(false);
  }, [usuarioId]);

  useEffect(() => {
    if (!usuarioId) return;
    let vigente = true;
    void cargarCadenas(usuarioId).then(({ lista, activa }) => {
      if (!vigente) return;
      setCadenas(lista);
      setActivaId(activa);
      setCargando(false);
    });
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  const elegir = useCallback(async (id: string) => {
    setActivaId(id);
    await AsyncStorage.setItem(CLAVE_ULTIMA, id);
  }, []);

  // Sin sesión: sin cadenas (derivado, sin setState en efectos).
  const valor = useMemo(
    () =>
      usuarioId
        ? { cadenas, activa: cadenas.find((c) => c.id === activaId) ?? null, cargando, elegir, recargar }
        : { cadenas: [], activa: null, cargando: false, elegir, recargar },
    [usuarioId, cadenas, activaId, cargando, elegir, recargar],
  );
  return <CadenaContexto.Provider value={valor}>{children}</CadenaContexto.Provider>;
}

export const useCadenaActiva = () => useContext(CadenaContexto);
