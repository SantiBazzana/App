import { CONSENTIMIENTOS_OPCIONALES, etiquetas, type TipoConsentimientoOpcional } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Aviso, EtiquetaSeccion, Lista } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { FilaConsentimiento } from "@/componentes/Consentimientos";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

type Elegidos = Record<TipoConsentimientoOpcional, boolean>;
const NINGUNO: Elegidos = { registro_nutricional: false, fotos_ia: false, medidas_corporales: false, compartir_entrenador: false, compartir_profesional: false, compartir_nutricionista: false };
// C-55: compartir con el nutricionista se acepta al elegirlo, en Nutrición, no al empezar.
const OPCIONALES = CONSENTIMIENTOS_OPCIONALES.filter((c) => c.tipo !== "compartir_nutricionista");

/**
 * Antes de empezar (C-06, mockup 1 y 2): términos y privacidad obligatorios y los consentimientos
 * opcionales, apagados por defecto. "Empezar" los guarda juntos; al quedar al día, el router pasa
 * solo a las pestañas.
 */
export default function AntesDeEmpezar() {
  const { tokens } = useApariencia();
  const { nombre } = useCadenaDeLaApp();
  const { otorgar, nutricionBloqueada, faltaFechaNacimiento } = useConsentimientos();
  const [acepto, setAcepto] = useState(false);
  const [elegidos, setElegidos] = useState<Elegidos>(NINGUNO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const empezar = async () => {
    setGuardando(true);
    setError(null);
    const opcionales = OPCIONALES.map((c) => c.tipo).filter((tipo) => elegidos[tipo]);
    const r = await otorgar(["terminos", "privacidad", ...opcionales]);
    if (!r.ok) {
      setError(r.mensaje);
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }} testID="antes-de-empezar">
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
        <Texto tamanio="xs" tono="acento" peso="bold" mayusculas>{nombre}</Texto>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("legal.antesDeEmpezar")}</Texto>
        <Texto tamanio="sm" tono="muted">{t("legal.intro")}</Texto>

        {/* El check y los enlaces van separados: un control dentro de otro confunde al tocar y a los lectores de pantalla. */}
        <View
          style={{
            flexDirection: "row",
            gap: tokens.space3,
            alignItems: "center",
            paddingVertical: tokens.space2,
            paddingHorizontal: tokens.space3,
            borderWidth: 1,
            borderColor: tokens.colorBorder,
            borderRadius: tokens.radiusLg,
            backgroundColor: tokens.colorSurface,
          }}
        >
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={t("legal.aceptoAccesible")}
            accessibilityState={{ checked: acepto }}
            onPress={() => setAcepto((v) => !v)}
            testID="acepto-legal"
            hitSlop={4}
            style={{ width: tokens.touchMin, height: tokens.touchMin, alignItems: "center", justifyContent: "center" }}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: tokens.radiusSm,
                borderWidth: 2,
                borderColor: acepto ? tokens.brandAccent : tokens.colorBorderStrong,
                backgroundColor: acepto ? tokens.brandAccent : "transparent",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {acepto ? <Texto tamanio="sm" peso="bold" tono="sobreAcento">✓</Texto> : null}
            </View>
          </Pressable>
          <Texto tamanio="sm" style={{ flexShrink: 1 }} onPress={() => setAcepto((v) => !v)} accessible={false}>
            {t("legal.acepto")}
            <Texto tamanio="sm" peso="semibold" tono="acento" accessibilityRole="link" onPress={() => router.push("/legal/terminos")}>
              {t("legal.terminos")}
            </Texto>
            {t("legal.y")}
            <Texto tamanio="sm" peso="semibold" tono="acento" accessibilityRole="link" onPress={() => router.push("/legal/privacidad")}>
              {t("legal.privacidad")}
            </Texto>
            .
          </Texto>
        </View>

        <EtiquetaSeccion>{t("legal.opcional")}</EtiquetaSeccion>
        <Lista>
          {OPCIONALES.map((c, i) => {
            const bloqueado = (c.tipo === "registro_nutricional" || c.tipo === "medidas_corporales") && (nutricionBloqueada || faltaFechaNacimiento);
            return (
              <FilaConsentimiento
                key={c.tipo}
                primera={i === 0}
                titulo={etiquetas.tipoConsentimiento[c.tipo]}
                // El de compartir con el entrenador aclara qué no ve (PA-03), como en el mockup.
                texto={bloqueado ? t(nutricionBloqueada ? "legal.necesitaTutor" : "legal.necesitaFecha") : c.tipo === "compartir_entrenador" ? `${c.resumen} ${c.detalle.at(-1) ?? ""}` : c.resumen}
                valor={!bloqueado && elegidos[c.tipo]}
                deshabilitado={bloqueado}
                onCambio={(v) => setElegidos((e) => ({ ...e, [c.tipo]: v }))}
                testID={`opcional-${c.tipo}`}
              />
            );
          })}
        </Lista>
        <Aviso texto={t("legal.avisoSalud")} />
      </ScrollView>

      <View style={{ padding: tokens.space4, paddingBottom: tokens.space5, gap: tokens.space2, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
        {error ? <Aviso tono="error" texto={error} testID="error-legal" /> : null}
        <Boton
          etiqueta={t("legal.empezar")}
          etiquetaCargando={t("legal.empezando")}
          grande
          disabled={!acepto}
          cargando={guardando}
          onPress={() => void empezar()}
        />
        {!acepto ? <Texto tamanio="xs" tono="muted" centrado>{t("legal.faltaAceptar")}</Texto> : null}
      </View>
    </SafeAreaView>
  );
}
