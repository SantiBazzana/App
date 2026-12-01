import { MaterialCommunityIcons } from "@expo/vector-icons";
import { PantallaDeEstado } from "@/componentes/PantallaDeEstado";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

/** Cadena de baja: el interruptor de servicio (spec app-de-la-cadena, "Servicio dado de baja"). */
export default function ServicioFinalizado() {
  const { tokens } = useApariencia();
  const { nombre } = useCadenaDeLaApp();
  return (
    <PantallaDeEstado
      acento={false}
      icono={<MaterialCommunityIcons name="minus-circle-outline" size={36} color={tokens.colorTextMuted} />}
      titulo={t("appDeLaCadena.finalizadoTitulo")}
      texto={t("appDeLaCadena.finalizadoTexto", { gimnasio: nombre })}
      testID="servicio-finalizado"
    />
  );
}
