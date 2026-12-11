import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { MiComentario } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Aviso, EstadoVacio, EtiquetaSeccion, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useMisComentarios } from "@/estado/comentarios";
import { t } from "@/i18n/t";
import { cuandoComento, nombreDeAutor, separarNuevos, textoDelEntrenamiento } from "@/lib/comentarios";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

/** Comentarios de tu entrenador (C-40, spec comentarios-en-la-app; mockups 2 a 7 de la app). */

function iniciales(nombre: string | null, apellido: string | null): string {
  return `${nombre?.[0] ?? ""}${apellido?.[0] ?? ""}`.toUpperCase() || "·";
}

function Comentario({ c, nuevo, ahora, zona }: { c: MiComentario; nuevo: boolean; ahora: Date; zona: string }) {
  const { tokens } = useApariencia();
  return (
    <Tarjeta testID={`comentario-${c.id}`} style={nuevo ? { borderColor: tokens.brandAccent } : undefined}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: tokens.brandAccentSoft,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Texto tamanio="sm" peso="bold" tono="acento">{iniciales(c.autorNombre, c.autorApellido)}</Texto>
        </View>
        <View style={{ flex: 1 }}>
          <Texto peso="semibold">{nombreDeAutor(c.autorNombre, c.autorApellido)}</Texto>
          <Texto tamanio="xs" tono="muted">
            {cuandoComento(c.creadoEn, ahora, zona)}
            {c.editado ? ` ${t("comentarios.editado")}` : ""}
          </Texto>
        </View>
        {nuevo ? (
          <View style={{ paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccent }}>
            <Texto tamanio="xs" peso="bold" tono="sobreAcento" testID={`nuevo-${c.id}`}>{t("comentarios.nuevo")}</Texto>
          </View>
        ) : null}
      </View>
      <Texto>{c.texto}</Texto>
      <Texto tamanio="xs" tono="muted">{textoDelEntrenamiento(c.entrenamientoTitulo, c.entrenamientoInicio, zona)}</Texto>
    </Tarjeta>
  );
}

export default function PantallaComentarios() {
  const { tokens } = useApariencia();
  const zona = zonaDelTelefono();
  const [ahora] = useState(() => new Date());
  const { comentarios, origen, hayMas, cargandoMas, verMas, reintentar } = useMisComentarios();
  // Los "Nuevo" se fijan al abrir: marcar leído no los borra de la vista hasta volver a entrar.
  const [nuevosAlAbrir, setNuevosAlAbrir] = useState<ReadonlySet<string> | null>(null);
  if (nuevosAlAbrir === null && origen !== "cargando") {
    setNuevosAlAbrir(new Set(separarNuevos(comentarios).nuevos.map((c) => c.id)));
  }
  const esNuevo = (c: MiComentario) => !c.leido || (nuevosAlAbrir?.has(c.id) ?? false);
  const nuevos = comentarios.filter(esNuevo);
  const anteriores = comentarios.filter((c) => !esNuevo(c));

  const vacio = comentarios.length === 0 && (origen === "servidor" || origen === "sin_conexion");

  return (
    <PantallaEjercicios testID="pantalla-comentarios">
      <BarraNavegacion titulo={t("comentarios.titulo")} respaldo="/inicio" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        {vacio ? null : <Texto tamanio="sm" tono="muted">{t("comentarios.bajada")}</Texto>}

        {origen === "sin_conexion" ? (
          <Aviso tono="advertencia" titulo={t("comentarios.sinConexionTitulo")} texto={t("comentarios.sinConexionTexto")} testID="aviso-sin-conexion" />
        ) : null}
        {origen === "error" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="error" titulo={t("comentarios.errorTitulo")} texto={t("comentarios.errorTexto")} testID="aviso-error" />
            <Boton etiqueta={t("comentarios.reintentar")} variante="secundario" onPress={reintentar} testID="reintentar" />
          </View>
        ) : null}
        {origen === "cargando" ? (
          <Texto tono="muted" testID="comentarios-cargando">{t("comentarios.cargando")}</Texto>
        ) : null}

        {vacio ? (
          <EstadoVacio
            icono={<MaterialCommunityIcons name="message-text-outline" size={28} color={tokens.brandAccentText} />}
            titulo={t("comentarios.vacioTitulo")}
            texto={t("comentarios.vacioTexto")}
          >
            <Boton etiqueta={t("comentarios.irAPrivacidad")} variante="secundario" onPress={() => router.push("/privacidad")} testID="ir-privacidad" />
          </EstadoVacio>
        ) : null}

        {nuevos.length > 0 && anteriores.length > 0 ? <EtiquetaSeccion>{t("comentarios.nuevos")}</EtiquetaSeccion> : null}
        {nuevos.map((c) => (
          <Comentario key={c.id} c={c} nuevo ahora={ahora} zona={zona} />
        ))}
        {nuevos.length > 0 && anteriores.length > 0 ? <EtiquetaSeccion>{t("comentarios.anteriores")}</EtiquetaSeccion> : null}
        {anteriores.map((c) => (
          <Comentario key={c.id} c={c} nuevo={false} ahora={ahora} zona={zona} />
        ))}

        {hayMas ? (
          <Boton etiqueta={t("comentarios.verMas")} variante="secundario" disabled={cargandoMas} onPress={verMas} testID="ver-mas" />
        ) : null}
      </ScrollView>
    </PantallaEjercicios>
  );
}
