import { router } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EditorMetas } from "@/componentes/nutricion/EditorMetas";
import { useMetasDeHoy, usePerfilParaMetas } from "@/estado/metas";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { calcularMetasDelCuestionario, valoresIniciales } from "@/lib/formulario-metas";
import { useApariencia } from "@/tema/apariencia";

/**
 * "Tus metas" desde Nutrición (C-22, D1-A): edita la configuración guardada. "Volver a calcular"
 * abre el cuestionario; "Restablecer" vuelve al cálculo con los datos guardados (D5).
 */
export default function Metas() {
  const { tokens } = useApariencia();
  const hoy = hoyIso();
  const { configuracion, cargando, error, reintentar } = useMetasDeHoy();
  const perfil = usePerfilParaMetas();
  const anterior = configuracion[0] ?? null;

  const barra = <BarraNavegacion titulo={t("metas.titulo")} respaldo="/nutricion" />;

  if (cargando || perfil.isPending) {
    return (
      <PantallaEjercicios>
        {barra}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("nutricion.cargando")} />
        </View>
      </PantallaEjercicios>
    );
  }

  if (error || !anterior) {
    return (
      <PantallaEjercicios>
        {barra}
        <View style={{ padding: tokens.space4, gap: tokens.space3 }}>
          <Aviso tono="error" texto={t("nutricion.errorCarga")} testID="error-metas" />
          <Boton etiqueta={t("nutricion.reintentar")} variante="secundario" onPress={reintentar} />
        </View>
      </PantallaEjercicios>
    );
  }

  const p = anterior.parametros;
  const fecha = perfil.data?.fechaNacimiento ?? null;
  const calculo =
    p && fecha
      ? calcularMetasDelCuestionario({ sexo: p.sexo, fechaNacimiento: fecha, alturaCm: p.alturaCm, pesoKg: p.pesoKg }, p.nivelActividad, anterior.objetivo, hoy)
      : null;

  return (
    <PantallaEjercicios testID="pantalla-metas">
      {barra}
      <EditorMetas
        inicial={valoresIniciales(configuracion, null)}
        calculadas={calculo?.metas ?? null}
        parametros={calculo?.parametros ?? p}
        objetivo={anterior.objetivo}
        editadaAntes={anterior.origen !== "calculada"}
        perfil={{}}
        onVolverACalcular={() => router.replace("/nutricion/objetivos")}
        onGuardado={() => router.dismissTo("/nutricion")}
      />
    </PantallaEjercicios>
  );
}
