import type { PreferenciasDeNotificacion } from "@app/shared";
import { router } from "expo-router";
import { Linking, ScrollView, View } from "react-native";
import { Aviso, FilaLista, Interruptor, Lista, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { usePermisoDePush, usePreferenciasDeNotificacion } from "@/estado/notificaciones";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

/** Preferencias de notificaciones (C-43, spec notificaciones-push; mockups 3 y 4 de la app). */

function Fila({ titulo, ayuda, valor, onCambio, testID }: { titulo: string; ayuda: string; valor: boolean; onCambio(v: boolean): void; testID: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, paddingVertical: tokens.space2 }}>
      <View style={{ flex: 1 }}>
        <Texto peso="semibold">{titulo}</Texto>
        <Texto tamanio="xs" tono="muted">{ayuda}</Texto>
      </View>
      <Interruptor valor={valor} onCambio={onCambio} etiqueta={titulo} testID={testID} />
    </View>
  );
}

export default function PreferenciasDeNotificaciones() {
  const { tokens } = useApariencia();
  const { preferencias, guardar } = usePreferenciasDeNotificacion();
  const { permiso, pedir } = usePermisoDePush();

  // Encender algo pide el permiso del teléfono en ese momento (D6): antes no tiene contexto.
  const cambiar = async (cambio: Partial<PreferenciasDeNotificacion>) => {
    const siguiente = { ...preferencias, ...cambio };
    guardar.mutate(siguiente);
    if (Object.values(cambio).some(Boolean) && permiso === "pendiente") await pedir();
  };

  return (
    <PantallaEjercicios testID="pantalla-preferencias-notificaciones">
      <BarraNavegacion titulo={t("notificaciones.prefTitulo")} respaldo="/notificaciones" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        <Texto tamanio="sm" tono="muted">{t("notificaciones.prefBajada")}</Texto>
        {permiso === "denegado" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="advertencia" titulo={t("notificaciones.permisoDenegadoTitulo")} texto={t("notificaciones.permisoDenegadoTexto")} testID="aviso-permiso-denegado" />
            <Boton etiqueta={t("notificaciones.abrirAjustes")} variante="secundario" onPress={() => void Linking.openSettings()} testID="abrir-ajustes" />
          </View>
        ) : null}
        {guardar.isError ? <Aviso tono="error" texto={t("notificaciones.guardadoError")} testID="aviso-guardado-error" /> : null}
        <Tarjeta>
          <Fila titulo={t("notificaciones.prefAvisos")} ayuda={t("notificaciones.prefAvisosAyuda")} valor={preferencias.avisos} onCambio={(v) => void cambiar({ avisos: v })} testID="pref-avisos" />
          <Fila titulo={t("notificaciones.prefComentarios")} ayuda={t("notificaciones.prefComentariosAyuda")} valor={preferencias.comentarios} onCambio={(v) => void cambiar({ comentarios: v })} testID="pref-comentarios" />
          <Fila titulo={t("notificaciones.prefResumen")} ayuda={t("notificaciones.prefResumenAyuda")} valor={preferencias.resumen} onCambio={(v) => void cambiar({ resumen: v })} testID="pref-resumen" />
        </Tarjeta>
        <Lista>
          <FilaLista
            primera
            titulo={t("notificaciones.prefRecordatorios")}
            subtitulo={t("notificaciones.prefRecordatoriosAyuda")}
            onPress={() => router.push("/recordatorios")}
            testID="ir-recordatorios"
          />
        </Lista>
      </ScrollView>
    </PantallaEjercicios>
  );
}
