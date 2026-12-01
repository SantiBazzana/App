import { MaterialCommunityIcons } from "@expo/vector-icons";
import { EstadoVacio, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Pantalla } from "@/componentes/Pantalla";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { useApariencia } from "@/tema/apariencia";

// Las acciones se habilitan con la sesión en vivo (C-16) y las rutinas (C-13).
export default function Entrenamiento() {
  const { tokens } = useApariencia();
  return (
    <Pantalla>
      <Texto tamanio="2xl" peso="bold">{t("entrenamiento.titulo")}</Texto>
      <Boton etiqueta={t("entrenamiento.empezarVacio")} grande disabled />
      <EtiquetaSeccion>{t("entrenamiento.misRutinas")}</EtiquetaSeccion>
      <EstadoVacio
        icono={<MaterialCommunityIcons name="clipboard-text-outline" size={28} color={tokens.brandAccentText} />}
        titulo={t("entrenamiento.vacioTitulo")}
        texto={t("entrenamiento.vacioTexto")}
      >
        <Boton etiqueta={t("entrenamiento.crearRutina")} variante="secundario" disabled />
        <Boton etiqueta={t("entrenamiento.explorar")} variante="fantasma" disabled />
      </EstadoVacio>
    </Pantalla>
  );
}
