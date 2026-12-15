import { MaterialCommunityIcons } from "@expo/vector-icons";
import { mostrarPeso, resumenDePeso } from "@app/shared";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Tarjeta } from "@/componentes/Basicos";
import { Texto } from "@/componentes/Texto";
import { useConsentimientos } from "@/estado/consentimientos";
import { useCuerpo } from "@/estado/cuerpo";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { fechaDeCuerpo } from "@/lib/cuerpo";
import { useApariencia } from "@/tema/apariencia";

/** Tarjeta «Cuerpo» en Progreso (C-34, mockups A): último peso y variación, o la invitación a activarlo. */
export function TarjetaCuerpo() {
  const { tokens } = useApariencia();
  const { vigente } = useConsentimientos();
  const { preferencias } = usePreferencias();
  const consentido = !!vigente("medidas_corporales");
  const cuerpo = useCuerpo(consentido);
  const resumen = cuerpo.data ? resumenDePeso(cuerpo.data.mediciones) : null;
  const unidad = t(`cuerpo.unidades.${preferencias.unidadPeso}`);
  const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

  const cuerpoTexto = !consentido ? (
    <Texto tamanio="sm" tono="muted">{t("cuerpo.tarjetaActivar")}</Texto>
  ) : resumen ? (
    <View>
      <Texto tamanio="2xl" peso="bold" testID="cuerpo-peso">
        {t("cuerpo.tarjetaPeso", { peso: `${decimal.format(mostrarPeso(resumen.pesoKg, preferencias.unidadPeso))} ${unidad}`, fecha: fechaDeCuerpo(resumen.fecha) })}
      </Texto>
      {resumen.variacionKg !== null ? (
        <Texto tamanio="sm" tono="muted" testID="cuerpo-variacion">
          {t("cuerpo.variacionKg", {
            variacion: `${resumen.variacionKg > 0 ? "+" : ""}${decimal.format(mostrarPeso(resumen.variacionKg, preferencias.unidadPeso))} ${unidad}`,
          })}
        </Texto>
      ) : null}
    </View>
  ) : (
    <Texto tamanio="sm" tono="muted">{cuerpo.isPending ? t("cuerpo.cargando") : t("cuerpo.tarjetaSinMedidas")}</Texto>
  );

  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t("cuerpo.abrir")} onPress={() => router.push("/cuerpo")} testID="tarjeta-cuerpo">
      <Tarjeta>
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
          <MaterialCommunityIcons name="human" size={24} color={tokens.brandAccentText} />
          <View style={{ flex: 1, gap: tokens.space1 }}>
            <Texto peso="bold" accessibilityRole="header">{t("cuerpo.titulo")}</Texto>
            {cuerpoTexto}
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color={tokens.colorTextSubtle} />
        </View>
      </Tarjeta>
    </Pressable>
  );
}
