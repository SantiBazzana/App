import * as AppleAuthentication from "expo-apple-authentication";
import { router } from "expo-router";
import { useState } from "react";
import { Platform, View } from "react-native";
import { CampoContrasena, Enlace, PantallaAcceso, SeparadorO } from "@/componentes/Acceso";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { t } from "@/i18n/t";
import { ingresar, ingresarConApple, ingresarConGoogle, type ResultadoAuth } from "@/lib/autenticacion";
import { botonesSociales } from "@/lib/botones-sociales";
import { cliente } from "@/lib/cliente";
import { mensajeDeError } from "@/lib/errores-auth";
import { useApariencia } from "@/tema/apariencia";

/**
 * Ingreso con email y contraseña, Apple y Google (spec acceso-a-la-cuenta, mockup 1 y 2).
 * Reemplaza el ingreso de desarrollo de C-04 (design D9).
 */
export default function Ingresar() {
  const { tokens, tema } = useApariencia();
  const { nombre } = useCadenaDeLaApp();
  const [email, setEmail] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<"email" | "apple" | "google" | null>(null);
  const sociales = botonesSociales(Platform.OS, !!cliente.google);

  // Con éxito, la sesión cambia y las guardas de navegación llevan a la pantalla que corresponde.
  const manejar = async (origen: "email" | "apple" | "google", accion: () => Promise<ResultadoAuth>) => {
    setEnviando(origen);
    setError(null);
    const r = await accion();
    setEnviando(null);
    if (r.ok && r.siguiente === "codigo") router.push({ pathname: "/verificar", params: { email: email.trim() } });
    else if (!r.ok) setError(mensajeDeError(r.error) || null);
  };
  const conEmail = () => void manejar("email", () => ingresar(email, contrasena));

  return (
    <PantallaAcceso>
      <Texto tamanio="xs" tono="acento" peso="bold" mayusculas>{nombre}</Texto>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("acceso.ingresoTitulo")}</Texto>
      {error ? <Aviso tono="error" texto={error} testID="error-ingreso" /> : null}
      <CampoTexto
        etiqueta={t("acceso.email")}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        autoComplete="email"
        error={error ? " " : undefined}
      />
      <CampoContrasena
        etiqueta={t("acceso.contrasena")}
        value={contrasena}
        onChangeText={setContrasena}
        textContentType="password"
        autoComplete="current-password"
        error={error ? " " : undefined}
        onSubmitEditing={conEmail}
      />
      <View style={{ alignItems: "flex-end", marginTop: -tokens.space2 }}>
        <Enlace texto={t("acceso.olvide")} onPress={() => router.push({ pathname: "/recuperar", params: { email: email.trim() } })} />
      </View>
      <Boton
        etiqueta={t("acceso.ingresar")}
        etiquetaCargando={t("acceso.ingresando")}
        grande
        cargando={enviando === "email"}
        disabled={!email.trim() || !contrasena || (enviando !== null && enviando !== "email")}
        onPress={conEmail}
      />
      {sociales.apple || sociales.google ? <SeparadorO /> : null}
      {sociales.apple ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={
            tema === "oscuro"
              ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
              : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
          }
          cornerRadius={tokens.radiusMd}
          style={{ height: tokens.touchPrimary }}
          onPress={() => void manejar("apple", ingresarConApple)}
        />
      ) : null}
      {sociales.google && cliente.google ? (
        <Boton
          etiqueta={t("acceso.continuarGoogle")}
          variante="secundario"
          grande
          cargando={enviando === "google"}
          onPress={() => {
            const config = cliente.google;
            if (config) void manejar("google", () => ingresarConGoogle(config));
          }}
        />
      ) : null}
      <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: tokens.space1, marginTop: "auto" }}>
        <Texto tamanio="sm" tono="muted">{t("acceso.sinCuenta")}</Texto>
        <Enlace texto={t("acceso.registrate")} onPress={() => router.push("/registro")} />
      </View>
    </PantallaAcceso>
  );
}
