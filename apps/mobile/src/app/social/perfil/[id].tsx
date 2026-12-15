import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, Hoja, PantallaEjercicios, PieDePantalla } from "@/componentes/Ejercicios";
import { Cifras, EstadoLectura, Inicial } from "@/componentes/social/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAccionSocial, usePerfilSocial } from "@/estado/social";
import { t } from "@/i18n/t";
import { accionSobrePerfil, textoDeErrorSocial } from "@/lib/social";
import { useApariencia } from "@/tema/apariencia";

/** Perfil de otro socio (C-46, mockups 9 y 10): alias, cifras, seguir y bloquear. */
export default function PerfilDeSocio() {
  const { tokens } = useApariencia();
  const { id } = useLocalSearchParams<{ id: string }>();
  const perfil = usePerfilSocial(id ?? "");
  const [confirmando, setConfirmando] = useState(false);
  const seguir = useAccionSocial((g, accion: "seguir_social" | "dejar_de_seguir_social") => accionSobrePerfil(g, accion, id));
  const bloquear = useAccionSocial(
    (g) => accionSobrePerfil(g, "bloquear_social", id),
    () => {
      setConfirmando(false);
      router.back();
    },
  );
  const p = perfil.data;

  return (
    <PantallaEjercicios testID="pantalla-perfil-social">
      <BarraNavegacion titulo={p?.alias ?? t("social.titulo")} respaldo="/social" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
        {!p ? <EstadoLectura consulta={perfil} /> : null}
        {p ? (
          <>
            <View style={{ alignItems: "center", gap: tokens.space2 }}>
              <Inicial alias={p.alias} grande />
              <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{p.alias}</Texto>
            </View>
            <Cifras valores={[[String(p.seguidores), t("social.seguidores")], [String(p.seguidos), t("social.siguiendoCifra")]]} />
            {seguir.error ? <Aviso tono="error" texto={textoDeErrorSocial(seguir.error)} /> : null}
            {p.esMio ? null : (
              <>
                <Boton
                  etiqueta={t(p.loSigo ? "social.siguiendo" : "social.seguir")}
                  variante={p.loSigo ? "secundario" : "primario"}
                  cargando={seguir.isPending}
                  onPress={() => seguir.mutate(p.loSigo ? "dejar_de_seguir_social" : "seguir_social")}
                  testID="seguir"
                />
                {p.loSigo ? null : <Texto tamanio="sm" tono="muted" style={{ textAlign: "center" }}>{t("social.seguirParaVer", { alias: p.alias })}</Texto>}
              </>
            )}
          </>
        ) : null}
      </ScrollView>
      {p && !p.esMio ? (
        <PieDePantalla>
          <Boton etiqueta={t("social.bloquear")} variante="fantasma" onPress={() => setConfirmando(true)} testID="bloquear" />
        </PieDePantalla>
      ) : null}

      <Hoja visible={confirmando} onCerrar={() => setConfirmando(false)} titulo={t("social.bloquearTitulo", { alias: p?.alias ?? "" })}>
        <Texto tono="muted">{t("social.bloquearTexto")}</Texto>
        {bloquear.error ? <Aviso tono="error" texto={textoDeErrorSocial(bloquear.error)} /> : null}
        <Boton etiqueta={t("social.bloquear")} variante="peligro" cargando={bloquear.isPending} onPress={() => bloquear.mutate()} testID="confirmar-bloquear" />
        <Boton etiqueta={t("social.cancelar")} variante="fantasma" onPress={() => setConfirmando(false)} />
      </Hoja>
    </PantallaEjercicios>
  );
}
