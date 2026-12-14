import { crearRegistroSchema } from "@app/shared";
import { useState } from "react";
import { View } from "react-native";
import { Aviso, CampoTexto } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useConsentimientos } from "@/estado/consentimientos";
import { useSesion } from "@/estado/sesion";
import { t } from "@/i18n/t";
import { guardarFechaNacimiento } from "@/lib/autorizacion-tutor";
import { enmascararFecha, fechaTipeadaAIso, hoyIso } from "@/lib/fecha";
import { useApariencia } from "@/tema/apariencia";

/** C-52 (mockup 6): sin fecha de nacimiento no se activa el registro nutricional; se carga una sola vez. */
export function PedirFecha() {
  const { tokens } = useApariencia();
  const { sesion } = useSesion();
  const { cadena, servicio } = useCadenaDeLaApp();
  const { recargar } = useConsentimientos();
  const [fecha, setFecha] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const guardar = async () => {
    const valida = crearRegistroSchema(hoyIso()).shape.fechaNacimiento.safeParse(fechaTipeadaAIso(fecha) ?? "");
    if (!valida.success) return setError(t("erroresTutor.FECHA_REVISAR"));
    if (!sesion || !cadena) return;
    setGuardando(true);
    setError(null);
    const r = await guardarFechaNacimiento(sesion.user.id, cadena.id, valida.data);
    setGuardando(false);
    if (r.ok) recargar?.();
    else setError(r.mensaje);
  };

  return (
    <View style={{ gap: tokens.space4, paddingVertical: tokens.space4 }} testID="nutricion-sin-fecha">
      <Texto tamanio="2xl" peso="bold" accessibilityRole="header">{t("autorizacionTutor.fechaTitulo")}</Texto>
      <CampoTexto
        etiqueta={t("acceso.fechaNacimiento")}
        placeholder={t("acceso.fechaAyuda")}
        value={fecha}
        onChangeText={(v) => setFecha(enmascararFecha(v))}
        keyboardType="number-pad"
        error={error ?? undefined}
      />
      <Aviso tono="advertencia" texto={t("autorizacionTutor.fechaAviso")} />
      <Boton
        etiqueta={t("autorizacionTutor.fechaGuardar")}
        etiquetaCargando={t("autorizacionTutor.fechaGuardando")}
        grande
        cargando={guardando}
        disabled={!fecha || servicio === "suspendido"}
        onPress={() => void guardar()}
      />
    </View>
  );
}
