import { calcularEdad, MAYORIA_DE_EDAD, fechaLocal } from "@app/shared";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EditorMetas } from "@/componentes/nutricion/EditorMetas";
import { useContextoEjercicios } from "@/estado/ejercicios";
import { useMetasDeHoy, usePerfilParaMetas } from "@/estado/metas";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { deficitMenorHabilitado } from "@/lib/profesionales";
import { calcularMetasDelCuestionario, valoresIniciales } from "@/lib/formulario-metas";
import { useMiNutricionista } from "@/estado/nutricionista";
import { zonaDelTelefono } from "@/lib/progreso";
import { useApariencia } from "@/tema/apariencia";

const diaYMes = (iso: string) => fechaLocal(new Date(iso), zonaDelTelefono()).split("-").slice(1).reverse().join("/");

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
  const { gimnasioId } = useContextoEjercicios();
  const fechaNac = perfil.data?.fechaNacimiento ?? null;
  const esMenor = !!fechaNac && calcularEdad(fechaNac, hoy) < MAYORIA_DE_EDAD;
  // Q1 (C-33): si «bajar grasa» quedó de cuando un profesional lo habilitó y ya no vale, la app lo avisa.
  const habilitado = useQuery({
    queryKey: ["deficit-menor", gimnasioId],
    queryFn: () => deficitMenorHabilitado(gimnasioId!),
    enabled: !!gimnasioId && esMenor && anterior?.objetivo === "bajar_grasa",
  });
  const { datos: nutricionista } = useMiNutricionista();
  const habilitadoPorNutricionista = esMenor ? (nutricionista?.vinculo?.deficitHabilitadoEn ?? null) : null;
  const deficitPerdido = esMenor && anterior?.objetivo === "bajar_grasa" && habilitado.data === false;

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
      {anterior.origen === "profesional" ? <Aviso tono="info" texto={t("metas.dePro")} testID="aviso-metas-profesional" /> : null}
      {habilitadoPorNutricionista ? (
        <Aviso
          titulo={t("metas.deficitNutricionistaTitulo")}
          texto={t("metas.deficitNutricionista", { nombre: nutricionista?.vinculo?.nombre ?? "", fecha: diaYMes(habilitadoPorNutricionista) })}
          testID="aviso-deficit-nutricionista"
        />
      ) : null}
      {deficitPerdido ? <Aviso tono="advertencia" texto={t("metas.deficitPerdido")} testID="aviso-deficit-perdido" /> : null}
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
