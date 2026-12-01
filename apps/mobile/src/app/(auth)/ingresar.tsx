import { Redirect } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { supabase } from "@/lib/supabase";
import { AparienciaProvider, useApariencia } from "@/tema/apariencia";

/**
 * Ingreso de DESARROLLO (design D5): solo en builds de desarrollo, con los usuarios ficticios
 * del seed. En producción redirige a la bienvenida y el formulario se elimina del bundle.
 * C-05 lo reemplaza por el login real (email, Google y Apple).
 */
export default function Ingresar() {
  if (!__DEV__) return <Redirect href="/bienvenida" />;
  return <IngresoDesarrollo />;
}

function IngresoDesarrollo() {
  const { tema, escala } = useApariencia();
  return (
    <AparienciaProvider tema={tema} escala={escala} colorAcento={null}>
      <Formulario />
    </AparienciaProvider>
  );
}

function Formulario() {
  const { tokens } = useApariencia();
  const [email, setEmail] = useState("socio.centro@ejemplo.test");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [enviando, setEnviando] = useState(false);

  const ingresar = async () => {
    setEnviando(true);
    setError(undefined);
    const { error: e } = await supabase.auth.signInWithPassword({ email, password: contrasena });
    setEnviando(false);
    if (e) setError(t("ingresoDesarrollo.error"));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colorBg }}>
      <View style={{ padding: tokens.space6, gap: tokens.space4 }} testID="ingreso-desarrollo-formulario">
        <Texto tamanio="2xl" peso="bold">{t("ingresoDesarrollo.titulo")}</Texto>
        <Texto tamanio="sm" tono="muted">{t("ingresoDesarrollo.aviso")}</Texto>
        <CampoTexto
          etiqueta={t("ingresoDesarrollo.email")}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <CampoTexto
          etiqueta={t("ingresoDesarrollo.contrasena")}
          value={contrasena}
          onChangeText={setContrasena}
          secureTextEntry
          error={error}
        />
        <Boton etiqueta={t("ingresoDesarrollo.ingresar")} grande onPress={ingresar} disabled={enviando} />
      </View>
    </SafeAreaView>
  );
}
