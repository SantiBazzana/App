import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Aviso, EstadoVacio } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { t } from "@/i18n/t";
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

// "Configurar mis objetivos" se habilita con el cuestionario nutricional (C-22).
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
      <Texto tamanio="2xl" peso="bold">{t("nutricion.titulo")}</Texto>
      {conConsentimiento ? (
        <EstadoVacio
          icono={<MaterialCommunityIcons name="chart-donut" size={28} color={tokens.brandAccentText} />}
          titulo={t("nutricion.vacioTitulo")}
          texto={t("nutricion.vacioTexto")}
        >
          <Boton etiqueta={t("nutricion.configurar")} grande disabled />
        </EstadoVacio>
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
