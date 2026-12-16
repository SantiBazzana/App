import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Rol } from "@app/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { cliente } from "@/lib/cliente";
import { mensajeDeCanje } from "@/lib/codigo-invitacion";
import { canjearPendiente, canjearPorEmail } from "@/lib/invitaciones";
import { supabase } from "@/lib/supabase";
import {
  colorDeLaApp,
  recargarAlVolver,
  servicioDeLaApp,
  type EstadoDeCadena,
  type EstadoMembresia,
  type EstadoServicio,
} from "./reglas-cadena-de-la-app";
import { useSesion } from "./sesion";

export interface Cadena {
  id: string;
  nombre: string;
  colorAcento: string | null;
  roles: Rol[];
  /** Sedes habituales del socio (o, sin rol socio, sus sedes de trabajo). */
  sedes: { id: string; nombre: string }[];
  /** Módulo de máquinas con QR (C-38, design D8): sin él no hay "Escanear máquina". */
  moduloMaquinas: boolean;
}

interface EstadoCadenaDeLaApp {
  /** Nombre visible: el de la cadena en la plataforma o, antes de conocerla, el del build. */
  nombre: string;
  /** Acento efectivo (design D6): plataforma si es válido; si no, el del build. */
  colorAcento: string;
  servicio: EstadoServicio | null;
  /** Cadena de baja (C-54): último día de servicio ("2027-01-15"); si no, null. */
  finDeServicio: string | null;
  membresia: EstadoMembresia;
  cadena: Cadena | null;
  /** Vuelve a cargar la membresía (por ejemplo, después de canjear una invitación). */
  recargar: () => void;
  /** Por qué falló el código guardado sin sesión, para mostrarlo en "Todavía no sos parte". */
  avisoCanje: string | null;
}

const CadenaContexto = createContext<EstadoCadenaDeLaApp>({
  nombre: cliente.nombreApp,
  colorAcento: cliente.colorAcento,
  servicio: null,
  finDeServicio: null,
  membresia: "cargando",
  cadena: null,
  recargar: () => {},
  avisoCanje: null,
});

type FilaMembresia = {
  rol: Rol;
  gimnasio: { id: string; nombre: string; nombre_app: string | null; color_acento: string | null; modulo_qr_maquinas?: boolean } | null;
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
    moduloMaquinas: primera.gimnasio.modulo_qr_maquinas ?? false,
  };
}

const CLAVE_SERVICIO = `estado-servicio:${cliente.slugCadena}`;
const CLAVE_FIN = `fin-de-servicio:${cliente.slugCadena}`;
const ESTADOS: readonly EstadoDeCadena[] = ["activo", "suspendido", "baja", "borrada"];
const esEstado = (v: unknown): v is EstadoDeCadena => ESTADOS.includes(v as EstadoDeCadena);

/** Estado del servicio (D4): consulta pública; sin conexión, el último conocido o "activo". */
async function consultarServicio(): Promise<EstadoDeCadena> {
  const { data, error } = await supabase.rpc("estado_servicio", { p_slug: cliente.slugCadena });
  if (!error && esEstado(data)) {
    await AsyncStorage.setItem(CLAVE_SERVICIO, data);
    return data;
  }
  const cache = await AsyncStorage.getItem(CLAVE_SERVICIO);
  return esEstado(cache) ? cache : "activo";
}

/** Último día de una cadena en baja; sin conexión, el último conocido. */
async function consultarFin(): Promise<string | null> {
  const { data, error } = await supabase.rpc("fin_de_servicio", { p_slug: cliente.slugCadena });
  if (!error && typeof data === "string") {
    await AsyncStorage.setItem(CLAVE_FIN, data);
    return data;
  }
  return AsyncStorage.getItem(CLAVE_FIN);
}

async function cargarCadena(usuarioId: string): Promise<Cadena | null> {
  const { data } = await supabase
    .from("membresia")
    .select(
      "rol, gimnasio:gimnasio_id!inner(id, slug, nombre, nombre_app, color_acento, modulo_qr_maquinas), membresia_sede(baja_en, sede:sede_id(id, nombre))",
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
  const [estado, setEstado] = useState<EstadoDeCadena | null>(null);
  const [fin, setFin] = useState<string | null>(null);
  const [cadenaDe, setCadenaDe] = useState<{ usuarioId: string; cadena: Cadena | null } | null>(null);

  useEffect(() => {
    let vigente = true;
    void consultarServicio().then(async (s) => {
      const ultimoDia = s === "baja" ? await consultarFin() : null;
      if (!vigente) return;
      setFin(ultimoDia);
      setEstado(s);
    });
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  // Al iniciar sesión (o al pedir recargar): primero canjea el código guardado sin sesión y las
  // invitaciones por email (C-07, D6–D7); después carga la membresía en la cadena de la app.
  const [version, setVersion] = useState(0);
  const [avisoCanje, setAvisoCanje] = useState<{ usuarioId: string; texto: string } | null>(null);
  const ultimaCarga = useRef(0);
  useEffect(() => {
    if (!usuarioId) return;
    let vigente = true;
    void (async () => {
      const pendiente = await canjearPendiente();
      if (vigente && pendiente && !pendiente.ok) setAvisoCanje({ usuarioId, texto: mensajeDeCanje(pendiente.error) });
      await canjearPorEmail();
      const cadena = await cargarCadena(usuarioId);
      ultimaCarga.current = Date.now();
      if (vigente) setCadenaDe({ usuarioId, cadena });
    })();
    return () => {
      vigente = false;
    };
  }, [usuarioId, version]);

  // C-37 (D8): al volver a primer plano, recarga la cadena para tomar el color nuevo del panel sin
  // cerrar sesión. Solo la cadena: los canjes ya corrieron al iniciar sesión.
  useEffect(() => {
    if (!usuarioId) return;
    let vigente = true;
    const sub = AppState.addEventListener("change", (estado) => {
      if (!recargarAlVolver(estado, ultimaCarga.current, Date.now())) return;
      ultimaCarga.current = Date.now();
      void cargarCadena(usuarioId).then((cadena) => {
        if (vigente) setCadenaDe({ usuarioId, cadena });
      });
    });
    return () => {
      vigente = false;
      sub.remove();
    };
  }, [usuarioId]);
  const recargar = useCallback(() => setVersion((v) => v + 1), []);

  const valor = useMemo<EstadoCadenaDeLaApp>(() => {
    // Derivado: la membresía cargada vale solo para el usuario actual.
    const cargada = usuarioId && cadenaDe?.usuarioId === usuarioId ? cadenaDe : null;
    const cadena = cargada?.cadena ?? null;
    const membresia: EstadoMembresia = !usuarioId || !cargada ? "cargando" : cadena ? "si" : "no";
    return {
      nombre: cadena?.nombre ?? cliente.nombreApp,
      colorAcento: colorDeLaApp(cadena?.colorAcento ?? null, cliente.colorAcento),
      servicio: servicioDeLaApp(estado),
      finDeServicio: estado === "baja" ? fin : null,
      membresia,
      cadena,
      recargar,
      avisoCanje: avisoCanje && avisoCanje.usuarioId === usuarioId ? avisoCanje.texto : null,
    };
  }, [usuarioId, cadenaDe, estado, fin, recargar, avisoCanje]);

  return <CadenaContexto.Provider value={valor}>{children}</CadenaContexto.Provider>;
}

export const useCadenaDeLaApp = () => useContext(CadenaContexto);
