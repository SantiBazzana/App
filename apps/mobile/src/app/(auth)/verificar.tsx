import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { CampoCodigo, Enlace, PantallaAcceso } from "@/componentes/Acceso";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { reenviarCodigo, verificarCodigo } from "@/lib/autenticacion";
import { mensajeDeError } from "@/lib/errores-auth";
import { useApariencia } from "@/tema/apariencia";

const ESPERA_REENVIO_S = 60;

/** Código de verificación del email (spec acceso-a-la-cuenta, mockup 4). */
export default function Verificar() {
  const { tokens } = useApariencia();
  const { email = "" } = useLocalSearchParams<{ email?: string }>();
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [espera, setEspera] = useState(ESPERA_REENVIO_S);

  useEffect(() => {
    if (espera <= 0) return;
    const id = setTimeout(() => setEspera((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [espera]);

  // Con el código correcto la sesión se inicia y las guardas llevan a la app.
  const confirmar = async () => {
    setError(null);
    setEnviando(true);
    const r = await verificarCodigo(email, codigo);
    setEnviando(false);
    if (!r.ok) setError(mensajeDeError(r.error) || null);
  };

  const reenviar = async () => {
    setError(null);
    const r = await reenviarCodigo(email);
    if (r.ok) {
      setAviso(t("acceso.codigoReenviado"));
      setEspera(ESPERA_REENVIO_S);
    } else setError(mensajeDeError(r.error) || null);
  };

  return (
    <PantallaAcceso volver={t("acceso.cambiarEmail")}>
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("acceso.codigoTitulo")}</Texto>
      <Texto tamanio="sm" tono="muted">{t("acceso.codigoTexto", { email })}</Texto>
      {error ? <Aviso tono="error" texto={error} testID="error-codigo" /> : null}
      {aviso && !error ? <Aviso texto={aviso} /> : null}
      <CampoCodigo valor={codigo} onCambio={setCodigo} error={!!error} />
      <Boton
        etiqueta={t("acceso.confirmar")}
        etiquetaCargando={t("acceso.confirmando")}
        grande
        cargando={enviando}
        disabled={codigo.length !== 6}
        onPress={() => void confirmar()}
      />
      <Texto tamanio="xs" tono="muted">
        {espera > 0 ? t("acceso.noLlego", { segundos: espera }) : t("acceso.noLlegoListo")}
      </Texto>
      <Enlace texto={t("acceso.otroCodigo")} deshabilitado={espera > 0} onPress={() => void reenviar()} />
      <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: tokens.space1, marginTop: "auto" }}>
        <Texto tamanio="sm" tono="muted">{t("acceso.yaTenesCuenta")}</Texto>
        <Enlace texto={t("acceso.ingresa")} onPress={() => router.replace("/ingresar")} />
      </View>
    </PantallaAcceso>
  );
}
