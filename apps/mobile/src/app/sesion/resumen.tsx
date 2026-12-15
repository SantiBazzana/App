import { MaterialCommunityIcons } from "@expo/vector-icons";
import { esClaveLogro, MAX_TITULO_ENTRENAMIENTO, resumenDeEntrenamiento, type UnidadPeso, mostrarPeso } from "@app/shared";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Aviso, Interruptor } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { HojaCompartir } from "@/componentes/social/HojaCompartir";
import { TarjetaLogroNuevo } from "@/componentes/Desafios";
import { Hoja, volver } from "@/componentes/Ejercicios";
import {
  FilaEstado,
  FotoResumen,
  ListaRecords,
  Metrica,
  MusculosTrabajados,
  NotaConIcono,
  TarjetaResumen,
  type RecordVista,
} from "@/componentes/Resumen";
import { OpcionMenu } from "@/componentes/Rutinas";
import { Texto } from "@/componentes/Texto";
import { useConsentimientos } from "@/estado/consentimientos";
import { useMarcarVistos } from "@/estado/desafios";
import { useAccionesOffline, useCatalogoSinConexion, useEntrenamientoLocal } from "@/estado/offline";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { ejerciciosDelResumen, valorDeRecord } from "@/lib/resumen";
import { hayRed } from "@/offline/red";
import { useApariencia } from "@/tema/apariencia";

/** Entrenamientos ya celebrados en esta ejecución de la app: se celebra una sola vez (design D8). */
const celebrados = new Set<string>();

const numero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
/** El volumen del resumen va redondeado a la unidad, en la unidad del socio. */
const volumenEn = (kg: number, unidad: UnidadPeso) => numero.format(Math.round(mostrarPeso(kg, unidad)));
const hora = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hour12: false });
const dia = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" });
const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Resumen al terminar (C-17, US-032; mockups 1 a 10). El entrenamiento ya está guardado
 * (design D2-A): título, foto y visibilidad se guardan al instante en el teléfono y se sincronizan.
 * Los récords son los que confirma el servidor (D3-A); se ven solos cuando sincroniza.
 */
export default function PantallaResumen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const { vigente } = useConsentimientos();
  const comparte = !!vigente("compartir_entrenador");
  const entreno = useEntrenamientoLocal(id ?? null);
  const catalogo = useCatalogoSinConexion();
  const acciones = useAccionesOffline();
  const e = entreno.data ?? null;

  const [titulo, setTitulo] = useState<string | null>(null);
  const [hojaFoto, setHojaFoto] = useState(false);
  const [compartiendo, setCompartiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conRed, setConRed] = useState(false);
  const [sinMovimiento, setSinMovimiento] = useState(false);
  // La visibilidad con la que terminó: si vino de la preferencia, se explica (mockup 5).
  const [visibleAlTerminar, setVisibleAlTerminar] = useState<boolean | null>(null);
  if (e && visibleAlTerminar === null) setVisibleAlTerminar(e.visibleEntrenador);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setSinMovimiento).catch(() => undefined);
  }, []);
  useEffect(() => {
    if (e?.estado === "pendiente") void hayRed().then(setConRed);
  }, [e?.estado]);

  const records = useMemo<RecordVista[]>(() => {
    if (!e) return [];
    const nombres = new Map((catalogo.data?.ejercicios ?? []).map((x) => [x.id, x.nombre]));
    return e.recordsNuevos.map((r) => ({
      ejercicioId: r.ejercicioId,
      tipoRecord: r.tipoRecord,
      nombre: nombres.get(r.ejercicioId) ?? t("sesion.ejercicioSinNombre"),
      valor: valorDeRecord(r.tipoRecord, r.valor, preferencias.unidadPeso),
    }));
  }, [e, catalogo.data, preferencias.unidadPeso]);

  const sincronizado = e?.estado === "sincronizado";
  // C-41: los logros que dio el servidor; verlos acá evita que Inicio los vuelva a anunciar.
  const logros = (e?.logrosNuevos ?? []).filter(esClaveLogro);
  useMarcarVistos(logros);
  // Si el entrenamiento ya no está en el teléfono (otro dispositivo lo borró, o se abrió un enlace viejo),
  // no hay nada que resumir: se vuelve al inicio en vez de quedarse cargando.
  const noEsta = entreno.isError;
  useEffect(() => {
    if (noEsta) volver("/inicio");
  }, [noEsta]);

  useEffect(() => {
    if (!e || !sincronizado || records.length === 0 || celebrados.has(e.id)) return;
    celebrados.add(e.id);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, [e, sincronizado, records.length]);

  if (!e || !acciones) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }}>
        <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />
      </SafeAreaView>
    );
  }

  const { todos, conMusculos } = ejerciciosDelResumen(e.ejercicios, catalogo.data?.ejercicios ?? []);
  const datos = { inicio: e.inicio, fin: e.fin, pesoCorporalKg: e.pesoCorporalKg };
  const resumen = resumenDeEntrenamiento({ ...datos, ejercicios: todos });
  const musculos = resumenDeEntrenamiento({ ...datos, ejercicios: conMusculos }).musculos;
  const tituloActual = titulo ?? e.titulo;

  const conError = async (p: Promise<unknown>) => {
    try {
      await p;
      setError(null);
    } catch {
      setError(t("resumen.errorGuardar"));
    }
  };
  const guardarTitulo = async () => {
    const limpio = tituloActual.trim();
    if (!limpio || limpio === e.titulo) {
      setTitulo(null);
      return;
    }
    await conError(acciones.editarEntrenamiento(e.id, { titulo: limpio }));
    setTitulo(null);
  };
  const listo = async () => {
    await guardarTitulo();
    volver("/inicio");
  };
  const elegirFoto = async (origen: "camara" | "galeria") => {
    setHojaFoto(false);
    const permiso = origen === "camara" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      setError(t("resumen.sinPermisoFoto"));
      return;
    }
    // La compresión (lado máximo y calidad) la hace la capa offline al copiar la foto (C-15).
    const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
    const r = origen === "camara" ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
    const asset = r.canceled ? null : r.assets[0];
    if (asset) await conError(acciones.adjuntarFoto(e.id, asset.uri));
  };

  const fin = e.fin ?? e.inicio;
  const horario = t("resumen.horario", {
    fecha: capitalizar(dia.format(new Date(e.inicio))),
    desde: hora.format(new Date(e.inicio)),
    hasta: hora.format(new Date(fin)),
  });
  const pendiente = e.estado !== "sincronizado";

  return (
    <SafeAreaView edges={["top", "bottom"]} style={{ flex: 1, backgroundColor: tokens.colorBg }} testID="resumen">
      <View style={{ flexDirection: "row", alignItems: "center", minHeight: tokens.touchMin, paddingHorizontal: tokens.space2 }}>
        <View style={{ width: 72 }} />
        <Texto tamanio="lg" peso="bold" centrado style={{ flex: 1 }} accessibilityRole="header">{t("resumen.titulo")}</Texto>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("resumen.listo")}
          onPress={() => void listo()}
          testID="listo-resumen"
          style={{ width: 72, minHeight: tokens.touchMin, alignItems: "flex-end", justifyContent: "center", paddingHorizontal: tokens.space3 }}
        >
          <Texto peso="semibold" tono="acento">{t("resumen.listo")}</Texto>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: tokens.space4, paddingBottom: tokens.space8, gap: tokens.space4 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: tokens.space2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1 }} testID="estado-guardado">
            <MaterialCommunityIcons name="check-circle-outline" size={18} color={tokens.colorSuccess} />
            <Texto tamanio="sm" peso="semibold" tono="exito">{t(pendiente && !conRed ? "resumen.guardadoTelefono" : "resumen.guardado")}</Texto>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.space2,
              minHeight: tokens.touchMin,
              marginHorizontal: -tokens.space3,
              paddingHorizontal: tokens.space3,
              borderRadius: tokens.radiusMd,
              borderWidth: 1,
              borderColor: titulo !== null ? tokens.brandAccent : "transparent",
              backgroundColor: titulo !== null ? tokens.colorSurface : "transparent",
            }}
          >
            <TextInput
              value={tituloActual}
              onChangeText={setTitulo}
              onEndEditing={() => void guardarTitulo()}
              onSubmitEditing={() => void guardarTitulo()}
              maxLength={MAX_TITULO_ENTRENAMIENTO}
              returnKeyType="done"
              accessibilityLabel={t("resumen.tituloEntreno")}
              testID="titulo-resumen"
              style={{ flex: 1, minWidth: 0, color: tokens.colorText, fontSize: tokens.text2xl, fontWeight: "700", paddingVertical: tokens.space1 }}
            />
            <MaterialCommunityIcons name="pencil-outline" size={18} color={tokens.colorTextSubtle} accessibilityLabel={t("resumen.cambiarTitulo")} />
          </View>
          {titulo !== null ? (
            <Texto tamanio="xs" tono="subtle" style={{ textAlign: "right" }}>{`${tituloActual.length} / ${MAX_TITULO_ENTRENAMIENTO}`}</Texto>
          ) : null}
          <Texto tamanio="sm" tono="muted">{horario}</Texto>
        </View>

        {error ? <Aviso tono="error" texto={error} testID="error-resumen" /> : null}
        {pendiente && !conRed ? <Aviso titulo={t("resumen.sinConexionTitulo")} texto={t("resumen.sinConexionTexto")} testID="aviso-sin-conexion" /> : null}

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
          <Metrica etiqueta={t("resumen.duracion")} valor={String(resumen.duracionMin)} unidad={t("resumen.minutos")} testID="metrica-duracion" />
          <Metrica etiqueta={t("resumen.volumen")} valor={volumenEn(resumen.volumenKg, preferencias.unidadPeso)} unidad={t(`unidades.${preferencias.unidadPeso}`)} testID="metrica-volumen" />
          <Metrica etiqueta={t("resumen.series")} valor={String(resumen.series)} testID="metrica-series" />
          <Metrica
            etiqueta={t("resumen.recordsNuevos")}
            valor={pendiente ? (conRed ? "…" : "—") : String(records.length)}
            destacada={records.length > 0}
            apagada={pendiente}
            testID="metrica-records"
          />
        </View>
        {resumen.seriesSinPesoCorporal > 0 ? (
          <NotaConIcono icono="information-outline" texto={t("resumen.sinPesoCorporal", { n: resumen.seriesSinPesoCorporal })} />
        ) : null}

        {logros.length > 0 ? (
          <TarjetaLogroNuevo logros={logros.map((clave) => ({ clave }))} frase sinMovimiento={sinMovimiento} testID="logros-resumen" />
        ) : null}

        {records.length > 0 ? (
          <ListaRecords records={records} sinMovimiento={sinMovimiento} />
        ) : (
          <TarjetaResumen titulo={pendiente ? t("resumen.records") : t("resumen.sinNovedades")}>
            {pendiente ? (
              conRed ? (
                <FilaEstado cargando texto={t("resumen.buscandoRecords")} />
              ) : (
                <FilaEstado icono="cloud-outline" texto={t("resumen.recordsPendientes")} />
              )
            ) : (
              <FilaEstado
                icono="check"
                texto={t("resumen.sinRecords", { volumen: `${volumenEn(resumen.volumenKg, preferencias.unidadPeso)} ${t(`unidades.${preferencias.unidadPeso}`)}` })}
              />
            )}
          </TarjetaResumen>
        )}

        {musculos.length > 0 ? (
          <TarjetaResumen titulo={t("resumen.musculos")} derecha={t("resumen.musculosSeries")}>
            <MusculosTrabajados musculos={musculos} />
          </TarjetaResumen>
        ) : null}
        {musculos.some((m) => !Number.isInteger(m.series)) ? <NotaConIcono icono="information-outline" texto={t("resumen.notaSecundario")} /> : null}

        {/* C-46: se comparte lo que ya tiene el servidor, así que hace falta que esté sincronizado. */}
        <Boton etiqueta={t("social.compartir")} variante="secundario" icono="share-variant-outline" disabled={pendiente} onPress={() => setCompartiendo(true)} testID="compartir-entreno" />
        {pendiente ? <Texto tamanio="xs" tono="muted" style={{ textAlign: "center" }}>{t("social.compartirPendiente")}</Texto> : null}
        <HojaCompartir tipo="entrenamiento" referencia={compartiendo ? e.id : null} onCerrar={() => setCompartiendo(false)} />

        <TarjetaResumen titulo={t("resumen.foto")}>
          <FotoResumen
            uri={e.fotoLocal ?? null}
            pendiente={!!e.fotoLocal && !e.fotoPath}
            onElegir={() => setHojaFoto(true)}
            onQuitar={() => void conError(acciones.quitarFoto(e.id))}
          />
        </TarjetaResumen>

        <TarjetaResumen titulo={t("resumen.entrenador")}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space4 }}>
            <View style={{ flex: 1 }}>
              <Texto>{t("resumen.visible")}</Texto>
              <Texto tamanio="xs" tono="muted">{comparte ? t("resumen.visibleTexto") : t("resumen.privado")}</Texto>
            </View>
            <Interruptor
              etiqueta={t("resumen.visible")}
              valor={comparte && e.visibleEntrenador}
              deshabilitado={!comparte}
              onCambio={(v) => void conError(acciones.editarEntrenamiento(e.id, { visibleEntrenador: v }))}
              testID="visible-entrenador"
            />
          </View>
          {!comparte ? (
            <>
              <NotaConIcono icono="lock-outline" texto={t("resumen.sinConsentimiento")} />
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push("/privacidad")}
                testID="ir-a-privacidad"
                style={{ minHeight: tokens.touchMin, flexDirection: "row", alignItems: "center", gap: 2 }}
              >
                <Texto tamanio="sm" peso="semibold" tono="acento">{t("resumen.irAPrivacidad")}</Texto>
                <MaterialCommunityIcons name="chevron-right" size={18} color={tokens.brandAccentText} />
              </Pressable>
            </>
          ) : visibleAlTerminar && preferencias.entrenosVisibles ? (
            <NotaConIcono icono="eye-outline" texto={t("resumen.visiblePorPreferencia")} />
          ) : (
            <NotaConIcono icono="lock-outline" texto={t("resumen.privadoPorDefecto")} />
          )}
        </TarjetaResumen>
      </ScrollView>

      <Hoja visible={hojaFoto} onCerrar={() => setHojaFoto(false)} titulo={t("resumen.fotoTitulo")} testID="hoja-foto">
        <OpcionMenu icono="camera-outline" texto={t("resumen.sacarFoto")} onPress={() => void elegirFoto("camara")} testID="foto-camara" />
        <OpcionMenu icono="image-outline" texto={t("resumen.elegirGaleria")} onPress={() => void elegirFoto("galeria")} testID="foto-galeria" />
        {e.fotoLocal ? (
          <OpcionMenu
            icono="trash-can-outline"
            texto={t("resumen.quitarFoto")}
            peligro
            onPress={() => {
              setHojaFoto(false);
              void conError(acciones.quitarFoto(e.id));
            }}
          />
        ) : null}
      </Hoja>
    </SafeAreaView>
  );
}
