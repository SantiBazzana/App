import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Rol } from "@app/shared";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { cliente } from "@/lib/cliente";
import { supabase } from "@/lib/supabase";
import { colorDeLaApp, type EstadoMembresia, type EstadoServicio } from "./reglas-cadena-de-la-app";
import { useSesion } from "./sesion";

export interface Cadena {
  id: string;
  nombre: string;
  colorAcento: string | null;
  roles: Rol[];
  /** Sedes habituales del socio (o, sin rol socio, sus sedes de trabajo). */
  sedes: { id: string; nombre: string }[];
}

interface EstadoCadenaDeLaApp {
  /** Nombre visible: el de la cadena en la plataforma o, antes de conocerla, el del build. */
  nombre: string;
  /** Acento efectivo (design D6): plataforma si es válido; si no, el del build. */
  colorAcento: string;
  servicio: EstadoServicio | null;
  membresia: EstadoMembresia;
  cadena: Cadena | null;
}

const CadenaContexto = createContext<EstadoCadenaDeLaApp>({
  nombre: cliente.nombreApp,
  colorAcento: cliente.colorAcento,
  servicio: null,
  membresia: "cargando",
  cadena: null,
});

type FilaMembresia = {
  rol: Rol;
  gimnasio: { id: string; nombre: string; nombre_app: string | null; color_acento: string | null } | null;
  membresia_sede: { baja_en: string | null; sede: { id: string; nombre: string } | null }[];
};

/** Une las membresías activas de la persona en la cadena de la app (una por rol). */
export function unirMembresias(filas: readonly FilaMembresia[]): Cadena | null {
  const primera = filas.find((f) => f.gimnasio);
  if (!primera?.gimnasio) return null;
  const sedesSocio = new Map<string, string>();
  const sedesOtras = new Map<string, string>();
  const roles: Rol[] = [];
  for (const f of filas) {
    if (!f.gimnasio) continue;
    roles.push(f.rol);
    for (const ms of f.membresia_sede) {
      if (ms.baja_en || !ms.sede) continue;
      (f.rol === "socio" ? sedesSocio : sedesOtras).set(ms.sede.id, ms.sede.nombre);
    }
  }
  const fuente = sedesSocio.size > 0 || roles.includes("socio") ? sedesSocio : sedesOtras;
  return {
    id: primera.gimnasio.id,
    nombre: primera.gimnasio.nombre_app ?? primera.gimnasio.nombre,
    colorAcento: primera.gimnasio.color_acento,
    roles,
    sedes: [...fuente].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es-AR")),
  };
}

const CLAVE_SERVICIO = `estado-servicio:${cliente.slugCadena}`;
const ESTADOS: readonly EstadoServicio[] = ["activo", "suspendido", "baja"];
const esEstado = (v: unknown): v is EstadoServicio => ESTADOS.includes(v as EstadoServicio);

/** Estado del servicio (D4): consulta pública; sin conexión, el último conocido o "activo". */
async function consultarServicio(): Promise<EstadoServicio> {
  const { data, error } = await supabase.rpc("estado_servicio", { p_slug: cliente.slugCadena });
  if (!error && esEstado(data)) {
    await AsyncStorage.setItem(CLAVE_SERVICIO, data);
    return data;
  }
  const cache = await AsyncStorage.getItem(CLAVE_SERVICIO);
  return esEstado(cache) ? cache : "activo";
}

async function cargarCadena(usuarioId: string): Promise<Cadena | null> {
  const { data } = await supabase
    .from("membresia")
    .select(
      "rol, gimnasio:gimnasio_id!inner(id, slug, nombre, nombre_app, color_acento), membresia_sede(baja_en, sede:sede_id(id, nombre))",
    )
    .eq("usuario_id", usuarioId)
    .eq("estado", "activa")
    .eq("gimnasio.slug", cliente.slugCadena);
  return unirMembresias((data ?? []) as unknown as FilaMembresia[]);
}

/** La cadena de este build (C-51, D6): estado del servicio y membresía de la persona en ella. */
export function CadenaDeLaAppProvider({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  const usuarioId = sesion?.user.id ?? null;
  const [servicio, setServicio] = useState<EstadoServicio | null>(null);
  const [cadenaDe, setCadenaDe] = useState<{ usuarioId: string; cadena: Cadena | null } | null>(null);

  useEffect(() => {
    let vigente = true;
    void consultarServicio().then((s) => {
      if (vigente) setServicio(s);
    });
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  useEffect(() => {
    if (!usuarioId) return;
    let vigente = true;
    void cargarCadena(usuarioId).then((cadena) => {
      if (vigente) setCadenaDe({ usuarioId, cadena });
    });
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  const valor = useMemo<EstadoCadenaDeLaApp>(() => {
    // Derivado: la membresía cargada vale solo para el usuario actual.
    const cargada = usuarioId && cadenaDe?.usuarioId === usuarioId ? cadenaDe : null;
    const cadena = cargada?.cadena ?? null;
    const membresia: EstadoMembresia = !usuarioId || !cargada ? "cargando" : cadena ? "si" : "no";
    return {
      nombre: cadena?.nombre ?? cliente.nombreApp,
      colorAcento: colorDeLaApp(cadena?.colorAcento ?? null, cliente.colorAcento),
      servicio,
      membresia,
      cadena,
    };
  }, [usuarioId, cadenaDe, servicio]);

  return <CadenaContexto.Provider value={valor}>{children}</CadenaContexto.Provider>;
}

export const useCadenaDeLaApp = () => useContext(CadenaContexto);
