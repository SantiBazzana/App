import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { volver } from "@/componentes/Ejercicios";
import { DialogoTexto } from "@/componentes/Rutinas";
import { BarraDescanso, Cronometro, HojaDescansoEjercicio, HojaElegirDescanso } from "@/componentes/sesion/Descanso";
import { DialogoSesion } from "@/componentes/sesion/Dialogos";
import { HojaEjercicio, HojaReordenar, HojaSerie } from "@/componentes/sesion/Hojas";
import { TarjetaEjercicio, type AccionesTarjeta } from "@/componentes/sesion/Tabla";
import { Texto } from "@/componentes/Texto";
import { useAccionesOffline, useCatalogoSinConexion, useSesionEnCurso } from "@/estado/offline";
import { useConsentimientos } from "@/estado/consentimientos";
import { useContextoEjercicios } from "@/estado/ejercicios";
import { usePreferencias } from "@/estado/preferencias";
import { useDescanso } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { descansoAlMarcar } from "@/lib/descanso";
import { reprogramarRecordatorios } from "@/lib/notificaciones";
import { visibilidadInicial } from "@/lib/resumen";
import { conteoDeSeries } from "@/lib/sesion";
import type { EjercicioLocal, SerieLocal } from "@/offline/tipos";
import { MAX_NOTA_EJERCICIO_ENTRENAMIENTO } from "@app/shared";
import { useApariencia } from "@/tema/apariencia";

type Dialogo = "terminar" | "nada-marcado" | "descartar" | null;

/** Ejercicios consecutivos de la misma superserie, para dibujarlos unidos (D13). */
function segmentos(ejercicios: readonly EjercicioLocal[]): EjercicioLocal[][] {
  const grupos: EjercicioLocal[][] = [];
  for (const e of ejercicios) {
    const ultimo = grupos.at(-1);
    const previo = ultimo?.at(-1);
    if (ultimo && previo && e.grupoSuperserie != null && previo.grupoSuperserie === e.grupoSuperserie) ultimo.push(e);
    else grupos.push([e]);
  }
  return grupos;
}

const mover = <T,>(xs: readonly T[], desde: number, hasta: number): T[] => {
  const copia = [...xs];
  const [x] = copia.splice(desde, 1);
  if (x !== undefined) copia.splice(hasta, 0, x);
  return copia;
};

/**
 * La sesión en curso (C-16): pantalla completa, todo se guarda en el teléfono en cada cambio.
 * La pantalla se apaga con el bloqueo automático de cada teléfono (decisión del 2026-12-04, para no
 * gastar batería en sesiones largas): el fin del descanso llega igual como notificación.
 */
export default function PantallaSesion() {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const { gimnasioId, usuarioId } = useContextoEjercicios();
  const consentimientos = useConsentimientos();
  const enCurso = useSesionEnCurso();
  const catalogo = useCatalogoSinConexion();
  const acciones = useAccionesOffline();
  const sesion = enCurso.data ?? null;
  const descanso = useDescanso(sesion?.id ?? null);
  const saliendo = useRef(false);

  const [opcionesDe, setOpcionesDe] = useState<string | null>(null);
  const [serieAbierta, setSerieAbierta] = useState<{ serieId: string; etiqueta: string; ejercicioId: string } | null>(null);
  const [descansoDe, setDescansoDe] = useState<string | null>(null);
  const [notaDe, setNotaDe] = useState<string | null>(null);
  const [quitarDe, setQuitarDe] = useState<string | null>(null);
  const [reordenar, setReordenar] = useState(false);
  const [elegirDescanso, setElegirDescanso] = useState(false);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [avisoPermiso, setAvisoPermiso] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sin sesión en curso (terminada o descartada en otro lado) no hay nada que mostrar. Se espera a
  // que la consulta termine de releerse: al "descartar y empezar", la caché dice "ninguna" por un
  // instante entre las dos escrituras y la pantalla se cerraría sola.
  useEffect(() => {
    if (enCurso.isSuccess && !enCurso.isFetching && !enCurso.data && !saliendo.current) {
      saliendo.current = true;
      volver("/inicio");
    }
  }, [enCurso.isSuccess, enCurso.isFetching, enCurso.data]);

  const nombres = useMemo(() => new Map((catalogo.data?.ejercicios ?? []).map((e) => [e.id, e.nombre])), [catalogo.data]);
  const nombreDe = (e: EjercicioLocal | undefined) => (e ? (nombres.get(e.ejercicioId) ?? t("sesion.ejercicioSinNombre")) : "");

  if (!sesion || !acciones) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }}>
        <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />
      </SafeAreaView>
    );
  }

  const ejercicios = sesion.ejercicios;
  const buscar = (id: string | null) => ejercicios.find((e) => e.id === id);
  const conError = async (p: Promise<unknown>) => {
    try {
      await p;
      setError(null);
    } catch {
      setError(t("sesion.invalido.generico"));
    }
  };
  const salir = () => {
    saliendo.current = true;
    volver("/inicio");
  };

  const marcar = async (ej: EjercicioLocal, serie: SerieLocal, completada: boolean) => {
    await acciones.marcarSerie(serie.id, completada);
    if (completada) {
      const duracionS = descansoAlMarcar(ejercicios, ej.id);
      if (duracionS == null) return;
      const siguiente = ej.series.findIndex((s) => s.id === serie.id) + 2;
      const cuerpo = siguiente <= ej.series.length ? t("sesion.seguirConSerieN", { ejercicio: nombreDe(ej), n: siguiente }) : undefined;
      if (await descanso.arrancar({ serieId: serie.id, duracionS, cuerpo })) setAvisoPermiso(true);
    } else if (descanso.estado?.serieId === serie.id) {
      await descanso.cancelar();
    }
  };

  const accionesDe = (ej: EjercicioLocal): AccionesTarjeta => ({
    onOpciones: () => setOpcionesDe(ej.id),
    onOpcionesSerie: (serie, etiqueta) => setSerieAbierta({ serieId: serie.id, etiqueta, ejercicioId: ej.id }),
    onGuardar: async (serieId, cambios) => {
      await acciones.editarSerie(serieId, cambios);
    },
    onMarcar: (serie, completada) => conError(marcar(ej, serie, completada)),
    onAgregarSerie: () => void conError(acciones.agregarSerie(ej.id)),
  });

  // C-17 (D2-A, D4): se guarda con la visibilidad inicial y se pasa al resumen. Se marca la salida
  // antes de guardar: al terminar, la sesión en curso pasa a "ninguna" y esta pantalla se cerraría sola.
  const terminar = async () => {
    saliendo.current = true;
    try {
      await descanso.cancelar();
      await acciones.terminar(sesion.id, {
        visibleEntrenador: visibilidadInicial({
          cargados: consentimientos.legal !== "cargando",
          vigentes: consentimientos.vigentes,
          preferencia: preferencias.entrenosVisibles,
        }),
      });
      // C-43: si ya entrenó hoy, el recordatorio de hoy no suena (mejor esfuerzo).
      if (gimnasioId && usuarioId) void reprogramarRecordatorios(usuarioId, gimnasioId, { entrenoHoy: true }).catch(() => undefined);
      setDialogo(null);
      router.replace({ pathname: "/sesion/resumen", params: { id: sesion.id } });
    } catch {
      saliendo.current = false;
      setDialogo(null);
      setError(t("sesion.errorGuardar"));
    }
  };
  const descartar = async () => {
    await descanso.cancelar();
    await acciones.descartar(sesion.id);
    setDialogo(null);
    salir();
  };

  const conteo = conteoDeSeries(ejercicios);
  const textoTerminar =
    conteo.sinMarcar === 0
      ? t("sesion.terminarTodas", { marcadas: conteo.marcadas })
      : conteo.sinMarcar === 1
        ? t("sesion.terminarUnaSinMarcar", { marcadas: conteo.marcadas })
        : t("sesion.terminarSinMarcar", { marcadas: conteo.marcadas, sinMarcar: conteo.sinMarcar });

  const abiertoOpciones = buscar(opcionesDe);
  const ejSerie = buscar(serieAbierta?.ejercicioId ?? null);
  const serie = ejSerie?.series.find((s) => s.id === serieAbierta?.serieId) ?? null;
  const ejDescanso = buscar(descansoDe);
  const ejNota = buscar(notaDe);
  const ejQuitar = buscar(quitarDe);
  const hechasDe = (e: EjercicioLocal) => e.series.filter((s) => s.completada).length;
  const ejDelDescanso = ejercicios.find((e) => e.series.some((s) => s.id === descanso.estado?.serieId));

  const quitar = (ej: EjercicioLocal) => {
    setOpcionesDe(null);
    if (hechasDe(ej) > 0) setQuitarDe(ej.id);
    else void conError(acciones.quitarEjercicio(ej.id));
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: tokens.colorBg }} testID="sesion">
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2, paddingHorizontal: tokens.space3, paddingBottom: tokens.space2, borderBottomWidth: 1, borderBottomColor: tokens.colorBorder }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("sesion.minimizar")}
          onPress={() => volver("/inicio")}
          testID="minimizar"
          style={{ width: tokens.touchMin, height: tokens.touchMin, alignItems: "center", justifyContent: "center" }}
        >
          <MaterialCommunityIcons name="chevron-down" size={26} color={tokens.colorText} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto tamanio="xs" tono="muted" numberOfLines={1} testID="titulo-sesion">{sesion.titulo}</Texto>
          <Cronometro inicio={sesion.inicio} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("sesion.botonDescanso")}
          onPress={() => setElegirDescanso(true)}
          testID="boton-descanso"
          style={{ width: tokens.touchMin, height: tokens.touchMin, borderRadius: tokens.radiusMd, borderWidth: 1, borderColor: tokens.colorBorder, backgroundColor: tokens.colorSurface2, alignItems: "center", justifyContent: "center" }}
        >
          <MaterialCommunityIcons name="timer-outline" size={22} color={tokens.colorText} />
        </Pressable>
        <Boton
          etiqueta={t("sesion.terminar")}
          onPress={() => setDialogo(conteo.marcadas === 0 ? "nada-marcado" : "terminar")}
          testID="terminar"
          style={{ alignSelf: "auto", paddingHorizontal: tokens.space4 }}
        />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: tokens.space3, gap: tokens.space3, paddingBottom: tokens.space8 }} keyboardShouldPersistTaps="handled">
          {avisoPermiso ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t("sesion.descanso.entendido")} onPress={() => setAvisoPermiso(false)} testID="aviso-permiso">
              <Aviso titulo={t("sesion.descanso.permisoTitulo")} texto={t("sesion.descanso.permisoTexto")} />
            </Pressable>
          ) : null}
          {error ? <Aviso tono="error" texto={error} testID="error-sesion" /> : null}
          {ejercicios.length === 0 ? <Texto tamanio="sm" tono="muted" centrado>{t("sesion.sinEjercicios")}</Texto> : null}
          {segmentos(ejercicios).map((grupo) => {
            const tarjetas = grupo.map((ej) => (
              <TarjetaEjercicio key={ej.id} ejercicio={ej} nombre={nombreDe(ej)} unidad={preferencias.unidadPeso} acciones={accionesDe(ej)} />
            ));
            return grupo.length > 1 ? (
              <View key={grupo[0]!.id} style={{ gap: tokens.space2, paddingLeft: tokens.space2, borderLeftWidth: 4, borderLeftColor: tokens.brandAccent }} testID="superserie">
                <Texto tamanio="xs" peso="bold" tono="acento" mayusculas>{t("sesion.superserie")}</Texto>
                {tarjetas}
              </View>
            ) : (
              tarjetas
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("sesion.agregarEjercicio")}
            onPress={() => router.push("/sesion/elegir-ejercicios")}
            testID="agregar-ejercicio"
            style={{ minHeight: tokens.touchPrimary, borderRadius: tokens.radiusLg, borderWidth: 1, borderStyle: "dashed", borderColor: tokens.colorBorderStrong, alignItems: "center", justifyContent: "center" }}
          >
            <Texto peso="semibold" tono="acento">{t("sesion.agregarEjercicio")}</Texto>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("sesion.descartarEntreno")}
            onPress={() => setDialogo("descartar")}
            testID="descartar"
            style={{ minHeight: tokens.touchMin, alignItems: "center", justifyContent: "center" }}
          >
            <Texto tamanio="sm" peso="semibold" tono="peligro">{t("sesion.descartarEntreno")}</Texto>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {descanso.estado ? (
        <BarraDescanso
          estado={descanso.estado}
          titulo={ejDelDescanso ? t("sesion.descanso.titulo", { ejercicio: nombreDe(ejDelDescanso) }) : t("sesion.descanso.tituloManual")}
          onAjustar={(d) => void descanso.ajustar(d)}
          onSaltar={() => void descanso.cancelar()}
          onFin={descanso.terminado}
        />
      ) : null}

      <HojaElegirDescanso
        visible={elegirDescanso}
        onCerrar={() => setElegirDescanso(false)}
        onEmpezar={(duracionS) => {
          setElegirDescanso(false);
          void descanso.arrancar({ serieId: null, duracionS }).then((negado) => negado && setAvisoPermiso(true));
        }}
      />
      <HojaEjercicio
        visible={!!abiertoOpciones}
        nombre={nombreDe(abiertoOpciones)}
        descansoS={abiertoOpciones?.descansoS ?? null}
        onCerrar={() => setOpcionesDe(null)}
        onNota={() => {
          setNotaDe(opcionesDe);
          setOpcionesDe(null);
        }}
        onDescanso={() => {
          setDescansoDe(opcionesDe);
          setOpcionesDe(null);
        }}
        onReemplazar={() => {
          const id = opcionesDe;
          setOpcionesDe(null);
          if (id) router.push({ pathname: "/sesion/elegir-ejercicios", params: { reemplazar: id } });
        }}
        onReordenar={() => {
          setOpcionesDe(null);
          setReordenar(true);
        }}
        onQuitar={() => abiertoOpciones && quitar(abiertoOpciones)}
      />
      <HojaSerie
        serie={serie}
        etiqueta={serieAbierta?.etiqueta ?? ""}
        ejercicio={nombreDe(ejSerie)}
        onCerrar={() => setSerieAbierta(null)}
        onCambiar={(cambios) => serie && void conError(acciones.editarSerie(serie.id, cambios))}
        onQuitar={() => {
          if (!serie) return;
          setSerieAbierta(null);
          if (descanso.estado?.serieId === serie.id) void descanso.cancelar();
          void conError(acciones.quitarSerie(serie.id));
        }}
      />
      <HojaDescansoEjercicio
        visible={!!ejDescanso}
        nombre={nombreDe(ejDescanso)}
        actual={ejDescanso?.descansoS ?? null}
        onCerrar={() => setDescansoDe(null)}
        onGuardar={(segundos) => {
          const id = descansoDe;
          setDescansoDe(null);
          if (id) void conError(acciones.editarEjercicio(id, { descansoS: segundos }));
        }}
      />
      <DialogoTexto
        visible={!!ejNota}
        titulo={t("sesion.ejercicio.notaTitulo", { nombre: nombreDe(ejNota) })}
        etiqueta={t("sesion.ejercicio.nota")}
        ayuda={t("sesion.ejercicio.notaAyuda")}
        valorInicial={ejNota?.nota ?? ""}
        maximo={MAX_NOTA_EJERCICIO_ENTRENAMIENTO}
        confirmar={t("sesion.ejercicio.guardar")}
        onConfirmar={(nota) => {
          const id = notaDe;
          setNotaDe(null);
          if (id) void conError(acciones.editarEjercicio(id, { nota }));
        }}
        onCancelar={() => setNotaDe(null)}
      />
      <HojaReordenar
        visible={reordenar}
        items={ejercicios.map((e) => ({
          id: e.id,
          nombre: nombreDe(e),
          detalle: hechasDe(e) > 0 ? t("sesion.ejercicio.seriesHechas", { n: e.series.length, hechas: hechasDe(e) }) : t("sesion.ejercicio.seriesCantidad", { n: e.series.length }),
        }))}
        onMover={(desde, hasta) => void conError(acciones.reordenarEjercicios(sesion.id, mover(ejercicios.map((e) => e.id), desde, hasta)))}
        onListo={() => setReordenar(false)}
      />
      <DialogoSesion
        visible={!!ejQuitar}
        titulo={t("sesion.ejercicio.quitarTitulo", { nombre: nombreDe(ejQuitar) })}
        texto={t("sesion.ejercicio.quitarTexto", { n: ejQuitar ? hechasDe(ejQuitar) : 0 })}
        peligro={{
          etiqueta: t("sesion.ejercicio.quitarConfirmar"),
          onPress: async () => {
            const id = quitarDe;
            setQuitarDe(null);
            if (id) await conError(acciones.quitarEjercicio(id));
          },
          testID: "confirmar-quitar",
        }}
        cancelar={{ etiqueta: t("sesion.cancelar"), onPress: () => setQuitarDe(null) }}
        testID="dialogo-quitar"
      />
      <DialogoSesion
        visible={dialogo === "terminar"}
        titulo={t("sesion.terminarTitulo")}
        texto={textoTerminar}
        primario={{ etiqueta: t("sesion.terminar"), onPress: terminar, testID: "confirmar-terminar" }}
        secundario={{ etiqueta: t("sesion.seguirEntrenando"), onPress: () => setDialogo(null) }}
        testID="dialogo-terminar"
      />
      <DialogoSesion
        visible={dialogo === "nada-marcado"}
        titulo={t("sesion.nadaMarcadoTitulo")}
        texto={t("sesion.nadaMarcadoTexto")}
        secundario={{ etiqueta: t("sesion.seguirEntrenando"), onPress: () => setDialogo(null) }}
        peligro={{ etiqueta: t("sesion.descartarEntreno"), onPress: () => setDialogo("descartar"), testID: "nada-marcado-descartar" }}
        testID="dialogo-nada-marcado"
      />
      <DialogoSesion
        visible={dialogo === "descartar"}
        titulo={t("sesion.descartarTitulo")}
        texto={conteo.marcadas > 0 ? t("sesion.descartarTexto", { n: conteo.marcadas }) : t("sesion.descartarTextoVacio")}
        peligro={{ etiqueta: t("sesion.descartar"), onPress: descartar, testID: "confirmar-descartar" }}
        cancelar={{ etiqueta: t("sesion.cancelar"), onPress: () => setDialogo(null) }}
        testID="dialogo-descartar"
      />
    </SafeAreaView>
  );
}
