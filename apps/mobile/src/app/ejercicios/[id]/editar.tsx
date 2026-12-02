import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator } from "react-native";
import { BarraNavegacion, EstadoCentrado, PantallaEjercicios } from "@/componentes/Ejercicios";
import { FormularioEjercicio } from "@/componentes/FormularioEjercicio";
import { useContextoEjercicios, useEjercicio } from "@/estado/ejercicios";
import { t } from "@/i18n/t";
import { esAccionPropia } from "@/lib/ejercicios";
import { useApariencia } from "@/tema/apariencia";

/** Editar un ejercicio personal propio (los demás solo se duplican). */
export default function EditarEjercicio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tokens } = useApariencia();
  const { usuarioId } = useContextoEjercicios();
  const consulta = useEjercicio(id);
  if (consulta.isPending) {
    return (
      <PantallaEjercicios>
        <BarraNavegacion />
        <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />
      </PantallaEjercicios>
    );
  }
  if (!consulta.data || !esAccionPropia(consulta.data, usuarioId)) {
    return (
      <PantallaEjercicios>
        <BarraNavegacion />
        <EstadoCentrado icono="dumbbell" titulo={t("fichaEjercicio.inexistenteTitulo")} texto={t("fichaEjercicio.inexistenteTexto")} />
      </PantallaEjercicios>
    );
  }
  return <FormularioEjercicio original={consulta.data} />;
}
