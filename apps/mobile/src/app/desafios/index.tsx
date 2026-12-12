import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { DesafioDeLaApp } from "@app/shared";
import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { Aviso, EstadoVacio, EtiquetaSeccion, FilaLista, Lista, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Avance, textoDelTerminado } from "@/componentes/Desafios";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useDesafios } from "@/estado/desafios";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { cuando, grupoDe, objetivoDe } from "@/lib/desafios";
import { useApariencia } from "@/tema/apariencia";

/** Lista de desafíos (C-41, mockups 2 y 12): en curso, próximos y los terminados en los que participó. */
export default function PantallaDesafios() {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const unidad = preferencias.unidadPeso;
  const { datos, origen, reintentar } = useDesafios();
  const de = (grupo: ReturnType<typeof grupoDe>) => (datos?.desafios ?? []).filter((d) => grupoDe(d) === grupo);
  // Primero aquellos en los que participa (mockup 2).
  const enCurso = de("enCurso").sort((a, b) => Number(b.participa) - Number(a.participa));
  const proximos = de("proximos");
  const terminados = de("terminados");
  const vacio = !!datos && datos.desafios.length === 0;
  const abrir = (d: DesafioDeLaApp) => router.push(`/desafios/${d.id}`);

  const tarjeta = (d: DesafioDeLaApp) => (
    <Pressable key={d.id} accessibilityRole="button" onPress={() => abrir(d)} testID={`desafio-${d.id}`}>
      <Tarjeta style={{ gap: tokens.space2 }}>
        <Texto peso="bold">{d.titulo}</Texto>
        <Texto tamanio="sm" tono="muted">{`${objetivoDe(d, unidad)} · ${cuando(d, datos!.hoy)}`}</Texto>
        {d.participa && d.estado !== "proximo" ? <Avance d={d} unidad={unidad} /> : null}
        {!d.participa && d.estado !== "proximo" ? <Boton etiqueta={t("desafios.verDesafio")} variante="secundario" onPress={() => abrir(d)} /> : null}
      </Tarjeta>
    </Pressable>
  );

  return (
    <PantallaEjercicios testID="pantalla-desafios">
      <BarraNavegacion titulo={t("desafios.titulo")} respaldo="/inicio" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        {origen === "sin_conexion" ? (
          <Aviso tono="advertencia" titulo={t("desafios.sinConexionTitulo")} texto={t("desafios.sinConexionTexto")} testID="aviso-sin-conexion" />
        ) : null}
        {origen === "error" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="error" titulo={t("desafios.errorTitulo")} texto={t("desafios.errorTexto")} />
            <Boton etiqueta={t("desafios.reintentar")} variante="secundario" onPress={reintentar} />
          </View>
        ) : null}
        {origen === "cargando" ? <Texto tono="muted">{t("desafios.cargando")}</Texto> : null}
        {vacio ? (
          <EstadoVacio
            icono={<MaterialCommunityIcons name="trophy-outline" size={28} color={tokens.brandAccentText} />}
            titulo={t("desafios.vacioTitulo")}
            texto={t("desafios.vacioTexto")}
          />
        ) : null}

        {enCurso.length > 0 ? <EtiquetaSeccion>{t("desafios.enCurso")}</EtiquetaSeccion> : null}
        {enCurso.map(tarjeta)}
        {proximos.length > 0 ? <EtiquetaSeccion>{t("desafios.proximos")}</EtiquetaSeccion> : null}
        {proximos.map(tarjeta)}
        {terminados.length > 0 ? (
          <>
            <EtiquetaSeccion>{t("desafios.terminados")}</EtiquetaSeccion>
            <Lista>
              {terminados.map((d, i) => (
                <FilaLista key={d.id} primera={i === 0} titulo={d.titulo} subtitulo={textoDelTerminado(d, unidad)} onPress={() => abrir(d)} testID={`desafio-${d.id}`} />
              ))}
            </Lista>
          </>
        ) : null}
      </ScrollView>
    </PantallaEjercicios>
  );
}
