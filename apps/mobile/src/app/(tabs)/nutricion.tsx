import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Aviso, EstadoVacio } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

// "Configurar mis objetivos" se habilita con el cuestionario nutricional (C-22).
export default function Nutricion() {
  const { tokens } = useApariencia();
  return (
    <Pantalla>
      <Texto tamanio="2xl" peso="bold">{t("nutricion.titulo")}</Texto>
      <EstadoVacio
        icono={<MaterialCommunityIcons name="chart-donut" size={28} color={tokens.brandAccentText} />}
        titulo={t("nutricion.vacioTitulo")}
        texto={t("nutricion.vacioTexto")}
      >
        <Boton etiqueta={t("nutricion.configurar")} grande disabled />
      </EstadoVacio>
      <Aviso texto={t("nutricion.avisoProfesional")} />
    </Pantalla>
  );
}
