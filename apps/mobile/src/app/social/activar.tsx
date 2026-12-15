import { MaterialCommunityIcons } from "@expo/vector-icons";
import { aliasSocialSchema, calcularEdad, MAYORIA_DE_EDAD, TEXTO_PERFIL_SOCIAL } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios, PieDePantalla } from "@/componentes/Ejercicios";
import { PedirFecha } from "@/componentes/nutricion/PedirFecha";
import { Texto } from "@/componentes/Texto";
import { useConsentimientos } from "@/estado/consentimientos";
import { useAccionSocial } from "@/estado/social";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { activarSocial, textoDeErrorSocial } from "@/lib/social";
import { useApariencia } from "@/tema/apariencia";

/** Activar Social (C-46, mockups 3 a 5): consentimiento y alias, con el aviso de que no sea ofensivo. */
export default function ActivarSocial() {
  const { tokens } = useApariencia();
  const { edad, faltaFechaNacimiento, autorizadoPorTutor, recargar } = useConsentimientos();
  const [alias, setAlias] = useState("");
  const [acepta, setAcepta] = useState(false);
  const activar = useAccionSocial(
    (g, valor: string) => activarSocial(g, valor),
    () => {
      recargar();
      router.back();
    },
  );
  const valido = aliasSocialSchema.safeParse(alias);
  const esMenor = !!edad?.fechaNacimiento && calcularEdad(edad.fechaNacimiento, hoyIso()) < MAYORIA_DE_EDAD;

  const menorSinAutorizar = !!edad && !faltaFechaNacimiento && esMenor && !autorizadoPorTutor;
  const conFormulario = !!edad && !faltaFechaNacimiento && !menorSinAutorizar;

  const contenido = () => {
    if (!edad) return <Texto tono="muted">{t("social.cargando")}</Texto>;
    if (faltaFechaNacimiento) return <PedirFecha />;
    if (menorSinAutorizar) {
      return (
        <View style={{ gap: tokens.space3 }} testID="social-menor">
          <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("social.menorTitulo")}</Texto>
          <Texto tono="muted">{t("social.menorTexto")}</Texto>
        </View>
      );
    }
    return (
      <>
        <CampoTexto
          etiqueta={t("social.alias")}
          value={alias}
          onChangeText={setAlias}
          maxLength={20}
          autoCorrect={false}
          ayuda={t("social.aliasAyuda")}
          error={alias.length > 0 && !valido.success ? t("social.errorAliasInvalido") : undefined}
          testID="alias"
        />
        <Aviso tono="advertencia" texto={t("social.aliasAviso")} testID="aviso-alias" />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: acepta }}
          onPress={() => setAcepta(!acepta)}
          style={{ flexDirection: "row", gap: tokens.space3, minHeight: tokens.touchMin }}
          testID="aceptar-social"
        >
          <MaterialCommunityIcons name={acepta ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={acepta ? tokens.brandAccentText : tokens.colorTextMuted} />
          <Texto tamanio="sm" style={{ flex: 1 }}>{TEXTO_PERFIL_SOCIAL.resumen}</Texto>
        </Pressable>
        {activar.error ? <Aviso tono="error" texto={textoDeErrorSocial(activar.error)} testID="error-activar" /> : null}
      </>
    );
  };

  return (
    <PantallaEjercicios testID="pantalla-activar-social">
      <BarraNavegacion titulo={t("social.activarSocial")} respaldo="/social" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }} keyboardShouldPersistTaps="handled">
        {contenido()}
      </ScrollView>
      {menorSinAutorizar ? (
        <PieDePantalla>
          <Boton etiqueta={t("social.pedirAutorizacion")} grande onPress={() => router.push("/tutor-email")} testID="pedir-autorizacion" />
        </PieDePantalla>
      ) : null}
      {conFormulario ? (
        <PieDePantalla>
          <Boton
            etiqueta={t("social.activar")}
            grande
            disabled={!valido.success || !acepta}
            cargando={activar.isPending}
            onPress={() => valido.success && activar.mutate(valido.data)}
            testID="confirmar-activar"
          />
        </PieDePantalla>
      ) : null}
    </PantallaEjercicios>
  );
}
