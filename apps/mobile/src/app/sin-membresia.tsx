import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Boton } from "@/componentes/Boton";
import { PantallaDeEstado } from "@/componentes/PantallaDeEstado";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useSesion } from "@/estado/sesion";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

/** Con sesión pero sin membresía activa en la cadena de la app (spec app-de-la-cadena). */
export default function SinMembresia() {
  const { tokens } = useApariencia();
  const { nombre } = useCadenaDeLaApp();
  const { sesion, cerrarSesion } = useSesion();
  return (
    <PantallaDeEstado
      acento
      icono={<MaterialCommunityIcons name="account-plus-outline" size={36} color={tokens.brandAccentText} />}
      titulo={t("appDeLaCadena.sinMembresiaTitulo", { gimnasio: nombre })}
      texto={t("appDeLaCadena.sinMembresiaTexto", { email: sesion?.user.email ?? "" })}
      testID="sin-membresia"
    >
      {/* El canje del código de invitación llega en C-07. */}
      <Boton etiqueta={t("appDeLaCadena.tengoCodigo")} grande disabled />
      <Boton etiqueta={t("appDeLaCadena.cerrarSesion")} variante="fantasma" onPress={() => void cerrarSesion()} />
    </PantallaDeEstado>
  );
}
