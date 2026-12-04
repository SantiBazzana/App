import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useCallback, useState } from "react";
import { DialogoSesion } from "@/componentes/sesion/Dialogos";
import { t } from "@/i18n/t";
import {
  ajustarDescanso,
  arrancarDescanso,
  cancelarDescanso,
  leerEstadoDescanso,
  type Arrancar,
  type EstadoDescanso,
} from "@/lib/descanso";
import { conteoDeSeries } from "@/lib/sesion";
import { ErrorOffline } from "@/offline/contexto";
import type { Empezar } from "@/offline/sesion-local";
import { useCadenaDeLaApp } from "./cadena-de-la-app";
import { useAccionesOffline, useSesionEnCurso } from "./offline";

/**
 * Estado de la pantalla de la sesión (C-16, D1). Las escrituras pasan por la capa offline de C-15;
 * acá viven el descanso (compartido entre la sesión y la barra de sesión en curso), el empezar
 * único (D12) y el aviso de "Entrenamiento guardado" que se ve al volver a las pestañas (D3).
 */

const CLAVE_DESCANSO = "descanso";
const CLAVE_AVISO = ["aviso-sesion"] as const;

/** Descanso de la sesión en curso: el mismo para la pantalla de la sesión y la barra (D6). */
export function useDescanso(entrenamientoId: string | null) {
  const consultas = useQueryClient();
  const clave = [CLAVE_DESCANSO, entrenamientoId] as const;
  const consulta = useQuery({
    queryKey: clave,
    queryFn: () => leerEstadoDescanso(entrenamientoId),
    enabled: !!entrenamientoId,
    staleTime: Infinity,
  });
  const fijar = useCallback(
    (estado: EstadoDescanso | null) => consultas.setQueryData([CLAVE_DESCANSO, entrenamientoId], estado),
    [consultas, entrenamientoId],
  );
  return {
    estado: consulta.data ?? null,
    /** Devuelve true si hay que explicar, por única vez, que sin permiso no va a sonar. */
    arrancar: async (datos: Omit<Arrancar, "entrenamientoId">): Promise<boolean> => {
      if (!entrenamientoId) return false;
      const r = await arrancarDescanso({ ...datos, entrenamientoId });
      fijar(r.estado);
      return r.avisarPermisoNegado;
    },
    ajustar: async (deltaS: number) => fijar(await ajustarDescanso(deltaS)),
    cancelar: async () => {
      await cancelarDescanso();
      fijar(null);
    },
    /** La cuenta llegó a cero en pantalla: el aviso ya sonó, solo se limpia el estado. */
    terminado: () => fijar(null),
  };
}

/** Aviso breve que se ve sobre las pestañas al volver de la sesión. */
export function useAvisoSesion() {
  const consultas = useQueryClient();
  const consulta = useQuery<string | null>({ queryKey: CLAVE_AVISO, queryFn: () => null, enabled: false });
  const mostrar = useCallback((texto: string) => consultas.setQueryData(CLAVE_AVISO, texto), [consultas]);
  const cerrar = useCallback(() => consultas.setQueryData(CLAVE_AVISO, null), [consultas]);
  return { aviso: consulta.data ?? null, mostrar, cerrar };
}

export const abrirSesion = () => router.push("/sesion");

const minutosDesde = (iso: string) => Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60_000));

/**
 * Un solo camino para empezar (D12): si hay una sesión en curso pregunta si retomarla o descartarla y
 * empezar la nueva; si no, la empieza y abre la pantalla de la sesión. `dialogo` va en la pantalla.
 */
export function useEmpezarSesion() {
  const acciones = useAccionesOffline();
  const enCurso = useSesionEnCurso();
  const { cadena, servicio } = useCadenaDeLaApp();
  const descanso = useDescanso(enCurso.data?.id ?? null);
  const [pendiente, setPendiente] = useState<Empezar | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const empezar = async (plan: Empezar) => {
    if (!acciones || ocupado) return;
    if (enCurso.data) {
      setPendiente(plan);
      return;
    }
    setOcupado(true);
    try {
      await acciones.empezar(plan);
      abrirSesion();
    } catch (e) {
      // Otra sesión que la consulta todavía no veía: se pregunta igual.
      if (e instanceof ErrorOffline && e.codigo === "SESION_EN_CURSO") {
        await enCurso.refetch();
        setPendiente(plan);
      } else throw e;
    } finally {
      setOcupado(false);
    }
  };

  const actual = enCurso.data;
  const dialogo =
    actual && pendiente ? (
      <DialogoSesion
        visible
        titulo={t("sesion.enCursoTitulo")}
        texto={t("sesion.enCursoTexto", {
          titulo: actual.titulo,
          minutos: minutosDesde(actual.inicio),
          n: conteoDeSeries(actual.ejercicios).marcadas,
        })}
        primario={{
          etiqueta: t("sesion.retomar", { titulo: actual.titulo }),
          onPress: () => {
            setPendiente(null);
            abrirSesion();
          },
        }}
        peligro={{
          etiqueta: t("sesion.descartarYEmpezar", { titulo: actual.titulo, nuevo: pendiente.titulo }),
          onPress: async () => {
            if (!acciones) return;
            await descanso.cancelar();
            await acciones.descartar(actual.id);
            await acciones.empezar(pendiente);
            setPendiente(null);
            abrirSesion();
          },
        }}
        cancelar={{ etiqueta: t("sesion.cancelar"), onPress: () => setPendiente(null) }}
        testID="dialogo-en-curso"
      />
    ) : null;

  return {
    empezar: (plan: Empezar) => void empezar(plan),
    dialogo,
    /** Con la cadena suspendida o sin cadena activa no se empieza (spec "Empezar una sesión"). */
    disponible: !!acciones && !!cadena && servicio !== "suspendido",
  };
}

/** Título de una sesión vacía: "Entrenamiento del jueves". */
export function tituloSesionVacia(ahora: Date = new Date()): string {
  const dia = new Intl.DateTimeFormat("es-AR", { weekday: "long" }).format(ahora);
  return t("sesion.tituloVacio", { dia });
}
