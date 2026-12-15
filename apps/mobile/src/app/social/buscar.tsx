import { MIN_BUSQUEDA_SOCIAL } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView } from "react-native";
import { CampoTexto, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EstadoLectura, FilaPerfil } from "@/componentes/social/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAccionSocial, useBusquedaSocial } from "@/estado/social";
import { t } from "@/i18n/t";
import { accionSobrePerfil } from "@/lib/social";
import { useApariencia } from "@/tema/apariencia";

/** Buscar por alias (C-46, mockup 8): desde 3 letras y solo dentro de la cadena. */
export default function BuscarSocios() {
  const { tokens } = useApariencia();
  const [texto, setTexto] = useState("");
  const consulta = texto.trim();
  const activa = consulta.length >= MIN_BUSQUEDA_SOCIAL;
  const busqueda = useBusquedaSocial(consulta, activa);
  const seguir = useAccionSocial((g, id: string) => accionSobrePerfil(g, "seguir_social", id));

  return (
    <PantallaEjercicios testID="pantalla-buscar-social">
      <BarraNavegacion titulo={t("social.buscar")} respaldo="/social" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }} keyboardShouldPersistTaps="handled">
        <CampoTexto etiqueta={t("social.buscarEtiqueta")} value={texto} onChangeText={setTexto} maxLength={20} autoCorrect={false} autoCapitalize="none" ayuda={t("social.buscarAyuda")} testID="buscar-alias" />
        {activa && !busqueda.data ? <EstadoLectura consulta={busqueda} /> : null}
        {activa && busqueda.data?.length === 0 ? <Texto tono="muted">{t("social.sinResultados")}</Texto> : null}
        {activa && busqueda.data && busqueda.data.length > 0 ? (
          <Tarjeta style={{ gap: tokens.space2 }}>
            {busqueda.data.map((p) => (
              <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push({ pathname: "/social/perfil/[id]", params: { id: p.id } })} testID={`perfil-${p.alias}`}>
                <FilaPerfil
                  alias={p.alias}
                  derecha={
                    p.loSigo ? (
                      <Texto tamanio="sm" tono="muted">{t("social.siguiendo")}</Texto>
                    ) : (
                      <Boton etiqueta={t("social.seguir")} onPress={() => seguir.mutate(p.id)} testID={`seguir-${p.alias}`} />
                    )
                  }
                />
              </Pressable>
            ))}
          </Tarjeta>
        ) : null}
      </ScrollView>
    </PantallaEjercicios>
  );
}
