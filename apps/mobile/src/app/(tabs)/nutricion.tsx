import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { Aviso, EstadoVacio } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { MetasDeHoy } from "@/componentes/nutricion/MetasDeHoy";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { useMetasDeHoy } from "@/estado/metas";
import { t } from "@/i18n/t";
import { fechaLarga } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/** Estado centrado de la pestaña cuando falta el consentimiento (mockup 7 y 8). */
function EstadoNutricion({
  bloqueada,
  children,
}: {
  bloqueada: boolean;
  children: ReactNode;
}) {
  const { tokens } = useApariencia();
  return (
    <View style={{ alignItems: "center", gap: tokens.space4, paddingVertical: tokens.space8 }} testID={bloqueada ? "nutricion-bloqueada" : "nutricion-sin-consentimiento"}>
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: bloqueada ? tokens.colorWarningSoft : tokens.brandAccentSoft,
        }}
      >
        <MaterialCommunityIcons
          name={bloqueada ? "lock-outline" : "food-apple-outline"}
          size={36}
          color={bloqueada ? tokens.colorWarning : tokens.brandAccentText}
        />
      </View>
      <Texto tamanio="2xl" peso="bold" centrado accessibilityRole="header">
        {bloqueada ? t("nutricionConsentimiento.bloqueadaTitulo") : t("nutricionConsentimiento.activarTitulo")}
      </Texto>
      <Texto tono="muted" centrado style={{ maxWidth: 300 }}>
        {bloqueada ? t("nutricionConsentimiento.bloqueadaTexto") : t("nutricionConsentimiento.activarTexto")}
      </Texto>
      <View style={{ alignSelf: "stretch", gap: tokens.space3, marginTop: tokens.space2 }}>{children}</View>
    </View>
  );
}

/** Con el consentimiento: las metas de hoy, o el estado vacío que abre el cuestionario (C-22). */
function ConConsentimiento() {
  const { tokens } = useApariencia();
  const { meta, configuracion, huboEntreno, cargando } = useMetasDeHoy();
  if (cargando) return <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("nutricion.cargando")} />;
  if (meta) return <MetasDeHoy meta={meta} configuracion={configuracion} huboEntreno={huboEntreno} />;
  return (
    <EstadoVacio
      icono={<MaterialCommunityIcons name="chart-donut" size={28} color={tokens.brandAccentText} />}
      titulo={t("nutricion.vacioTitulo")}
      texto={t("nutricion.vacioTexto")}
    >
      <Boton etiqueta={t("nutricion.configurar")} grande onPress={() => router.push("/nutricion/objetivos")} testID="configurar-objetivos" />
    </EstadoVacio>
  );
}

export default function Nutricion() {
  const { tokens } = useApariencia();
  const { servicio } = useCadenaDeLaApp();
  const { vigente, otorgar, nutricionBloqueada } = useConsentimientos();
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conConsentimiento = !!vigente("registro_nutricional");

  const activar = async () => {
    setActivando(true);
    setError(null);
    const r = await otorgar(["registro_nutricional"]);
    setActivando(false);
    if (!r.ok) setError(r.mensaje);
  };

  return (
    <Pantalla>
      <View style={{ gap: tokens.space1 }}>
        <Texto tamanio="2xl" peso="bold">{t("nutricion.titulo")}</Texto>
        {conConsentimiento ? <Texto tamanio="sm" tono="muted">{fechaLarga()}</Texto> : null}
      </View>
      {conConsentimiento ? (
        <ConConsentimiento />
      ) : nutricionBloqueada ? (
        <EstadoNutricion bloqueada>
          <Boton etiqueta={t("nutricionConsentimiento.pedirAutorizacion")} variante="secundario" grande disabled />
        </EstadoNutricion>
      ) : (
        <EstadoNutricion bloqueada={false}>
          {error ? <Aviso tono="error" texto={error} testID="error-nutricion" /> : null}
          <Boton
            etiqueta={t("nutricionConsentimiento.activar")}
            etiquetaCargando={t("nutricionConsentimiento.activando")}
            grande
            cargando={activando}
            disabled={servicio === "suspendido"}
            onPress={() => void activar()}
          />
          <Boton
            etiqueta={t("nutricionConsentimiento.verQueIncluye")}
            variante="fantasma"
            onPress={() => router.push("/legal/registro_nutricional")}
          />
        </EstadoNutricion>
      )}
      <Aviso texto={t("nutricion.avisoProfesional")} />
    </Pantalla>
  );
}
