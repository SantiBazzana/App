import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { Notificacion } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { Aviso, EstadoVacio, EtiquetaSeccion, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { irAlDestino, useMisNotificaciones, usePermisoDePush } from "@/estado/notificaciones";
import { t } from "@/i18n/t";
import { cuandoLlego, textoDeNotificacion } from "@/lib/notificaciones";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

/** Bandeja de notificaciones (C-43, spec notificaciones-push; mockups 2, 4 y 8 de la app). */

const ICONOS = { aviso: "bullhorn-outline", comentario: "message-text-outline", resumen: "chart-line", analisis_ia: "food-apple-outline", meta_profesional: "account-heart-outline", fin_de_servicio: "calendar-alert", dieta: "silverware-fork-knife", meta_nutricionista: "target", deficit_nutricionista: "target" } as const;

function Fila({ n, nueva, ahora, zona, alAbrir }: { n: Notificacion; nueva: boolean; ahora: Date; zona: string; alAbrir(): void }) {
  const { tokens } = useApariencia();
  const { titulo, bajada } = textoDeNotificacion(n);
  return (
    <Pressable accessibilityRole="button" onPress={alAbrir} testID={`notificacion-${n.id}`}>
      <Tarjeta style={nueva ? { borderColor: tokens.brandAccent } : undefined}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
            <MaterialCommunityIcons name={ICONOS[n.tipo]} size={18} color={tokens.brandAccentText} />
          </View>
          <View style={{ flex: 1 }}>
            <Texto peso="semibold">{titulo}</Texto>
            <Texto tamanio="xs" tono="muted">{cuandoLlego(n.creada_en, ahora, zona)}</Texto>
          </View>
          {nueva ? (
            <View style={{ paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccent }}>
              <Texto tamanio="xs" peso="bold" tono="sobreAcento" testID={`nueva-${n.id}`}>{t("notificaciones.nuevo")}</Texto>
            </View>
          ) : null}
        </View>
        <Texto tamanio="sm" tono="muted" numberOfLines={3}>{bajada}</Texto>
      </Tarjeta>
    </Pressable>
  );
}

export default function PantallaNotificaciones() {
  const { tokens } = useApariencia();
  const zona = zonaDelTelefono();
  const [ahora] = useState(() => new Date());
  const { notificaciones, estado, hayMas, cargandoMas, verMas, reintentar, marcarLeida } = useMisNotificaciones();
  const { permiso, pedir } = usePermisoDePush();
  // Los "Nuevo" se fijan al abrir: tocar una la marca leída pero sigue a la vista hasta volver a entrar.
  const [nuevasAlAbrir, setNuevasAlAbrir] = useState<ReadonlySet<string> | null>(null);
  if (nuevasAlAbrir === null && estado === "listo") {
    setNuevasAlAbrir(new Set(notificaciones.filter((n) => !n.leida_en).map((n) => n.id)));
  }
  const esNueva = (n: Notificacion) => !n.leida_en || (nuevasAlAbrir?.has(n.id) ?? false);
  const nuevas = notificaciones.filter(esNueva);
  const anteriores = notificaciones.filter((n) => !esNueva(n));
  const vacio = estado === "listo" && notificaciones.length === 0;

  const abrir = (n: Notificacion) => {
    if (!n.leida_en) void marcarLeida(n.id).catch(() => undefined);
    if (n.tipo !== "aviso") irAlDestino(n.tipo, n.analisis_id);
  };

  return (
    <PantallaEjercicios testID="pantalla-notificaciones">
      <BarraNavegacion titulo={t("notificaciones.titulo")} respaldo="/inicio" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        {permiso === "pendiente" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="advertencia" titulo={t("notificaciones.sinPushTitulo")} texto={t("notificaciones.sinPushTexto")} testID="aviso-sin-push" />
            <Boton etiqueta={t("notificaciones.activarPush")} variante="secundario" onPress={() => void pedir()} testID="activar-push" />
          </View>
        ) : null}
        {permiso === "denegado" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="advertencia" titulo={t("notificaciones.permisoDenegadoTitulo")} texto={t("notificaciones.permisoDenegadoTexto")} testID="aviso-permiso-denegado" />
            <Boton etiqueta={t("notificaciones.abrirAjustes")} variante="secundario" onPress={() => void Linking.openSettings()} testID="abrir-ajustes" />
          </View>
        ) : null}

        {estado === "error" || estado === "sin_conexion" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="error" titulo={t("notificaciones.errorTitulo")} texto={t("notificaciones.errorTexto")} testID="aviso-error" />
            <Boton etiqueta={t("notificaciones.reintentar")} variante="secundario" onPress={reintentar} testID="reintentar" />
          </View>
        ) : null}
        {estado === "cargando" ? <Texto tono="muted" testID="notificaciones-cargando">{t("notificaciones.cargando")}</Texto> : null}

        {vacio ? (
          <EstadoVacio
            icono={<MaterialCommunityIcons name="bell-outline" size={28} color={tokens.brandAccentText} />}
            titulo={t("notificaciones.vacioTitulo")}
            texto={t("notificaciones.vacioTexto")}
          />
        ) : null}

        {nuevas.length > 0 && anteriores.length > 0 ? <EtiquetaSeccion>{t("notificaciones.nuevas")}</EtiquetaSeccion> : null}
        {nuevas.map((n) => (
          <Fila key={n.id} n={n} nueva ahora={ahora} zona={zona} alAbrir={() => abrir(n)} />
        ))}
        {nuevas.length > 0 && anteriores.length > 0 ? <EtiquetaSeccion>{t("notificaciones.anteriores")}</EtiquetaSeccion> : null}
        {anteriores.map((n) => (
          <Fila key={n.id} n={n} nueva={false} ahora={ahora} zona={zona} alAbrir={() => abrir(n)} />
        ))}
        {hayMas ? <Boton etiqueta={t("notificaciones.verMas")} variante="secundario" disabled={cargandoMas} onPress={verMas} testID="ver-mas" /> : null}

        <Boton etiqueta={t("notificaciones.ajustes")} variante="fantasma" onPress={() => router.push("/notificaciones-preferencias")} testID="ir-preferencias" />
      </ScrollView>
    </PantallaEjercicios>
  );
}
