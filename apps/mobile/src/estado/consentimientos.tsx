import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  cargarConsentimientos,
  estadoLegal,
  nutricionBloqueada,
  otorgar as otorgarRemoto,
  retirar as retirarRemoto,
  type ConsentimientoVigente,
  type DatosEdad,
  type ResultadoConsentimiento,
  type TipoOtorgable,
} from "@/lib/consentimientos";
import { hoyIso } from "@/lib/fecha";
import { useCadenaDeLaApp } from "./cadena-de-la-app";
import type { EstadoLegal } from "./reglas-cadena-de-la-app";
import { useSesion } from "./sesion";

interface EstadoConsentimientos {
  legal: EstadoLegal;
  vigentes: readonly ConsentimientoVigente[];
  /** Menor sin autorización del tutor (RN-AU-04): no puede activar el registro nutricional. */
  nutricionBloqueada: boolean;
  /** Sin fecha de nacimiento no se activa el registro nutricional (C-52, D2). */
  faltaFechaNacimiento: boolean;
  /** Menor con la autorización de su tutor: falta que active, o ya activó (C-52). */
  autorizadoPorTutor: boolean;
  /** Fecha de nacimiento y autorización del tutor; null mientras carga (C-34: las fotos de progreso son solo para mayores). */
  edad: DatosEdad | null;
  /** Vuelve a leer: el tutor autoriza o revoca fuera de la app. */
  recargar: () => void;
  vigente: (tipo: ConsentimientoVigente["tipo"]) => ConsentimientoVigente | undefined;
  otorgar: (tipos: readonly TipoOtorgable[]) => Promise<ResultadoConsentimiento>;
  retirar: (tipo: TipoOtorgable) => Promise<ResultadoConsentimiento>;
}

const sinCambios = () => Promise.resolve<ResultadoConsentimiento>({ ok: true });

const ConsentimientosContexto = createContext<EstadoConsentimientos>({
  legal: "cargando",
  vigentes: [],
  nutricionBloqueada: false,
  faltaFechaNacimiento: false,
  autorizadoPorTutor: false,
  edad: null,
  recargar: () => {},
  vigente: () => undefined,
  otorgar: sinCambios,
  retirar: sinCambios,
});

type Cargados = { clave: string; vigentes: ConsentimientoVigente[]; edad: DatosEdad };
const claveCache = (clave: string) => `consentimientos:${clave}`;

/**
 * Consentimientos vigentes de la persona en la cadena de la app (C-06, D5). Se leen de la base
 * y se guardan en caché local: sin conexión vale el último estado conocido.
 */
export function ConsentimientosProvider({ children }: { children: ReactNode }) {
  const { sesion } = useSesion();
  const { cadena } = useCadenaDeLaApp();
  const usuarioId = sesion?.user.id ?? null;
  const gimnasioId = cadena?.id ?? null;
  const clave = usuarioId && gimnasioId ? `${usuarioId}:${gimnasioId}` : null;
  const [cargados, setCargados] = useState<Cargados | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!usuarioId || !gimnasioId || !clave) return;
    let vigente = true;
    void (async () => {
      const remotos = await cargarConsentimientos(usuarioId, gimnasioId);
      if (remotos) {
        await AsyncStorage.setItem(claveCache(clave), JSON.stringify(remotos));
        if (vigente) setCargados({ clave, ...remotos });
        return;
      }
      const cache = await AsyncStorage.getItem(claveCache(clave));
      const previos = cache ? (JSON.parse(cache) as Omit<Cargados, "clave">) : null;
      if (vigente) setCargados({ clave, vigentes: previos?.vigentes ?? [], edad: previos?.edad ?? { fechaNacimiento: null, tutorAutorizadoEn: null } });
    })();
    return () => {
      vigente = false;
    };
  }, [usuarioId, gimnasioId, clave, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const recargarSiOk = useCallback(async (resultado: Promise<ResultadoConsentimiento>) => {
    const r = await resultado;
    if (r.ok) setVersion((v) => v + 1);
    return r;
  }, []);

  const otorgar = useCallback(
    (tipos: readonly TipoOtorgable[]) => (gimnasioId ? recargarSiOk(otorgarRemoto(gimnasioId, tipos)) : sinCambios()),
    [gimnasioId, recargarSiOk],
  );
  const retirar = useCallback(
    (tipo: TipoOtorgable) => (gimnasioId ? recargarSiOk(retirarRemoto(gimnasioId, tipo)) : sinCambios()),
    [gimnasioId, recargarSiOk],
  );

  const valor = useMemo<EstadoConsentimientos>(() => {
    // Derivado: lo cargado vale solo para la persona y la cadena actuales.
    const actuales = cargados && cargados.clave === clave ? cargados : null;
    const vigentes = actuales?.vigentes ?? [];
    return {
      legal: actuales ? estadoLegal(vigentes) : "cargando",
      vigentes,
      nutricionBloqueada: actuales ? nutricionBloqueada(actuales.edad, hoyIso()) : false,
      faltaFechaNacimiento: actuales ? !actuales.edad.fechaNacimiento : false,
      autorizadoPorTutor: !!actuales?.edad.tutorAutorizadoEn,
      edad: actuales?.edad ?? null,
      recargar,
      vigente: (tipo) => vigentes.find((c) => c.tipo === tipo),
      otorgar,
      retirar,
    };
  }, [cargados, clave, otorgar, retirar, recargar]);

  return <ConsentimientosContexto.Provider value={valor}>{children}</ConsentimientosContexto.Provider>;
}

export const useConsentimientos = () => useContext(ConsentimientosContexto);
