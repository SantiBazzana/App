import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { CampoCodigo, CampoContrasena, ChecklistContrasena, PantallaAcceso } from "@/componentes/Acceso";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { contrasenaSchema } from "@app/shared";
import { t } from "@/i18n/t";
import { cambiarContrasenaConCodigo, pedirRecuperacion } from "@/lib/autenticacion";
import { mensajeDeError } from "@/lib/errores-auth";
import { useApariencia } from "@/tema/apariencia";

/**
 * Recuperación de la contraseña en dos pasos (spec acceso-a-la-cuenta, mockup 5 y 6):
 * email → código y contraseña nueva. El aviso no revela si el email existe.
 */
export default function Recuperar() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ email?: string }>();
  const [paso, setPaso] = useState<"email" | "codigo">("email");
  const [email, setEmail] = useState(params.email ?? "");
  const [codigo, setCodigo] = useState("");
  const [nueva, setNueva] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const pedir = async () => {
    setError(null);
    setEnviando(true);
    const r = await pedirRecuperacion(email);
    setEnviando(false);
    if (r.ok) setPaso("codigo");
    else setError(mensajeDeError(r.error) || null);
  };

  // Con éxito la sesión se inicia y las guardas llevan a la app.
  const cambiar = async () => {
    setError(null);
    if (!contrasenaSchema.safeParse(nueva).success) {
      setError(t("erroresAuth.contrasenaDebil"));
      return;
    }
    setEnviando(true);
    const r = await cambiarContrasenaConCodigo(email, codigo, nueva);
    setEnviando(false);
    if (!r.ok) setError(mensajeDeError(r.error) || null);
  };

  if (paso === "email") {
    return (
      <PantallaAcceso>
        <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("acceso.recuperarTitulo")}</Texto>
        <Texto tamanio="sm" tono="muted">{t("acceso.recuperarTexto")}</Texto>
        {error ? <Aviso tono="error" texto={error} /> : null}
        <CampoTexto
          etiqueta={t("acceso.email")}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
        />
        <Boton
          etiqueta={t("acceso.mandarCodigo")}
          etiquetaCargando={t("acceso.enviando")}
          grande
          cargando={enviando}
          disabled={!email.trim()}
          onPress={() => void pedir()}
        />
      </PantallaAcceso>
    );
  }

  return (
    <PantallaAcceso>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("acceso.nuevaTitulo")}</Texto>
      <Aviso texto={t("acceso.siRegistrado")} testID="aviso-recuperacion" />
      {error ? <Aviso tono="error" texto={error} testID="error-recuperacion" /> : null}
      <View style={{ gap: tokens.space1 }}>
        <Texto tamanio="sm" peso="medium">{t("acceso.codigo")}</Texto>
        <CampoCodigo valor={codigo} onCambio={setCodigo} error={!!error} />
      </View>
      <View style={{ gap: tokens.space2 }}>
        <CampoContrasena etiqueta={t("acceso.contrasenaNueva")} value={nueva} onChangeText={setNueva} textContentType="newPassword" autoComplete="new-password" />
        <ChecklistContrasena contrasena={nueva} />
      </View>
      <Boton
        etiqueta={t("acceso.cambiarContrasena")}
        etiquetaCargando={t("acceso.cambiando")}
        grande
        cargando={enviando}
        disabled={codigo.length !== 6 || !nueva}
        onPress={() => void cambiar()}
      />
    </PantallaAcceso>
  );
}
