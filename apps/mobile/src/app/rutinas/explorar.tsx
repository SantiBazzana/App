import { resumenDeEjercicios } from "@app/shared";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Lista, SelectorSegmentado } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, EstadoCentrado, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Avatar, FilaRutina } from "@/componentes/Rutinas";
import { Texto } from "@/componentes/Texto";
import { useRutinas } from "@/estado/rutinas";
import { t } from "@/i18n/t";
import { codigoDeErrorRutina, plantillasPorOrigen, type ResumenRutina } from "@/lib/rutinas";
import { useApariencia } from "@/tema/apariencia";

type Origen = "generales" | "delGimnasio" | "deEntrenadores";

const subtitulo = (r: ResumenRutina) => {
  const resumen = resumenDeEjercicios(r.resumen, r.cantidadEjercicios);
  return r.cantidadEjercicios === 1
    ? t("rutinas.cantidadEjercicio", { resumen })
    : t("rutinas.cantidadEjercicios", { n: r.cantidadEjercicios, resumen });
};

function ListaPlantillas({ rutinas }: { rutinas: readonly ResumenRutina[] }) {
  return (
    <Lista>
      {rutinas.map((r, i) => (
        <FilaRutina
          key={r.id}
          nombre={r.nombre}
          subtitulo={subtitulo(r)}
          primera={i === 0}
          onPress={() => router.push({ pathname: "/rutinas/[id]", params: { id: r.id } })}
        />
      ))}
    </Lista>
  );
}

// Explorar plantillas (C-13 D9): generales, del gimnasio y de los entrenadores de la cadena.
export default function Explorar() {
  const { tokens } = useApariencia();
  const consulta = useRutinas();
  const [origen, setOrigen] = useState<Origen>("generales");
  const plantillas = useMemo(() => plantillasPorOrigen(consulta.data ?? []), [consulta.data]);
  const error = consulta.isError ? codigoDeErrorRutina(consulta.error) : null;

  const vacio = <Texto tamanio="sm" tono="muted" centrado style={{ paddingVertical: tokens.space8 }}>{t("explorar.vacio")}</Texto>;
  let contenido;
  if (consulta.isPending) {
    contenido = <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />;
  } else if (error) {
    contenido = (
      <EstadoCentrado
        icono={error === "SIN_CONEXION" ? "wifi-off" : "alert-outline"}
        titulo={t(error === "SIN_CONEXION" ? "rutinas.sinConexionTitulo" : "rutinas.errorTitulo")}
        texto={t(error === "SIN_CONEXION" ? "rutinas.sinConexionTexto" : "rutinas.errorTexto")}
        testID="sin-conexion"
      >
        <Boton etiqueta={t("rutinas.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
      </EstadoCentrado>
    );
  } else if (origen === "deEntrenadores") {
    contenido = plantillas.deEntrenadores.length
      ? plantillas.deEntrenadores.map((g) => (
          <View key={g.autorId} style={{ gap: tokens.space2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
              <Avatar nombre={g.autorNombre ?? "?"} />
              <Texto tamanio="sm" peso="semibold">{g.autorNombre ?? ""}</Texto>
            </View>
            <ListaPlantillas rutinas={g.rutinas} />
          </View>
        ))
      : vacio;
  } else {
    const rutinas = origen === "generales" ? plantillas.generales : plantillas.delGimnasio;
    contenido = rutinas.length ? <ListaPlantillas rutinas={rutinas} /> : vacio;
  }

  return (
    <PantallaEjercicios testID="explorar">
      <BarraNavegacion titulo={t("explorar.titulo")} respaldo="/entrenamiento" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
        <SelectorSegmentado<Origen>
          etiqueta={t("explorar.origen")}
          seleccionado={origen}
          onCambio={setOrigen}
          opciones={[
            { valor: "generales", etiqueta: t("explorar.generales") },
            { valor: "delGimnasio", etiqueta: t("explorar.delGimnasio") },
            { valor: "deEntrenadores", etiqueta: t("explorar.deEntrenadores") },
          ]}
        />
        {contenido}
      </ScrollView>
    </PantallaEjercicios>
  );
}
