import { MaterialCommunityIcons } from "@expo/vector-icons";
import { presentarResumen, semanaDelResumen, type ResumenPresentado } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Aviso, EstadoVacio, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { usePreferencias } from "@/estado/preferencias";
import { useResumenSemanal } from "@/estado/notificaciones";
import { t } from "@/i18n/t";
import { formatearPeso } from "@/lib/formato";
import { useApariencia } from "@/tema/apariencia";

/** Resumen de la semana (C-43, spec resumen-semanal; mockups 6 y 7 de la app). */

const dia = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number) as [number, number, number];
  return `${d}/${m}`;
};

function comparacionEntrenamientos(diferencia: number): string {
  if (diferencia > 0) return t("notificaciones.resumenMasQueAntes", { n: diferencia });
  if (diferencia < 0) return t("notificaciones.resumenMenosQueAntes", { n: -diferencia });
  return t("notificaciones.resumenIgual");
}

function Nutricion({ n }: { n: NonNullable<ResumenPresentado["nutricion"]> }) {
  const { tokens } = useApariencia();
  if (n.dias === 0) {
    return (
      <EstadoVacio
        icono={<MaterialCommunityIcons name="food-apple-outline" size={28} color={tokens.brandAccentText} />}
        titulo={t("notificaciones.resumenSinNutricionTitulo")}
        texto={t("notificaciones.resumenSinNutricionTexto")}
      >
        <Boton etiqueta={t("notificaciones.irANutricion")} variante="secundario" onPress={() => router.push("/nutricion")} testID="ir-nutricion" />
      </EstadoVacio>
    );
  }
  const kcal = n.kcal;
  const proteinas = n.proteinas;
  return (
    <Tarjeta testID="resumen-nutricion">
      <Texto tamanio="sm" tono="muted" peso="semibold" mayusculas>{t("notificaciones.resumenNutricion")}</Texto>
      <Texto tamanio="xs" tono="muted">{n.dias === 1 ? t("notificaciones.resumenDiaRegistrado") : t("notificaciones.resumenDiasRegistrados", { n: n.dias })}</Texto>
      <View>
        <Texto tamanio="xs" tono="muted">{t("notificaciones.resumenCalorias")}</Texto>
        <Texto tamanio="xl" peso="bold" testID="resumen-kcal">{kcal.promedio !== null ? t("notificaciones.kcal", { n: Math.round(kcal.promedio) }) : "—"}</Texto>
        {kcal.meta !== null ? <Texto tamanio="xs" tono="muted">{t("notificaciones.resumenMeta", { valor: t("notificaciones.kcal", { n: Math.round(kcal.meta) }) })}</Texto> : null}
        {kcal.diferencia !== null ? (
          <Texto tamanio="sm" testID="resumen-kcal-diferencia">
            {kcal.diferencia === 0 ? t("notificaciones.resumenEnMeta") : kcal.diferencia > 0 ? t("notificaciones.resumenSobreMeta", { n: kcal.diferencia }) : t("notificaciones.resumenBajoMeta", { n: -kcal.diferencia })}
          </Texto>
        ) : null}
      </View>
      <View>
        <Texto tamanio="xs" tono="muted">{t("notificaciones.resumenProteinas")}</Texto>
        <Texto tamanio="xl" peso="bold" testID="resumen-proteinas">{proteinas.promedio !== null ? t("notificaciones.gramos", { n: Math.round(proteinas.promedio) }) : "—"}</Texto>
        {proteinas.meta !== null ? <Texto tamanio="xs" tono="muted">{t("notificaciones.resumenMeta", { valor: t("notificaciones.gramos", { n: Math.round(proteinas.meta) }) })}</Texto> : null}
        {proteinas.cumplida !== null && proteinas.promedio !== null && proteinas.meta !== null ? (
          <Texto tamanio="sm" testID="resumen-proteinas-estado">
            {proteinas.cumplida ? t("notificaciones.resumenProteinasCumplida") : t("notificaciones.resumenProteinasFalto", { n: Math.round(proteinas.meta - proteinas.promedio) })}
          </Texto>
        ) : null}
      </View>
    </Tarjeta>
  );
}

export default function ResumenSemanal() {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const [semana, setSemana] = useState<string | null>(null);
  const { resumen, estado, reintentar } = useResumenSemanal(semana);
  const p = resumen ? presentarResumen(resumen) : null;
  const irA = (delta: number) => resumen && setSemana(semanaDelResumen(resumen.semana, delta));

  return (
    <PantallaEjercicios testID="pantalla-resumen-semanal">
      <BarraNavegacion titulo={t("notificaciones.resumenPantalla")} respaldo="/inicio" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space3 }}>
        {estado === "error" ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="error" titulo={t("notificaciones.resumenErrorTitulo")} texto={t("notificaciones.errorTexto")} testID="aviso-error" />
            <Boton etiqueta={t("notificaciones.reintentar")} variante="secundario" onPress={reintentar} testID="reintentar" />
          </View>
        ) : null}
        {estado === "cargando" ? <Texto tono="muted">{t("notificaciones.cargando")}</Texto> : null}
        {p ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
              <Boton etiqueta={t("notificaciones.resumenAnterior")} variante="fantasma" onPress={() => irA(-1)} testID="semana-anterior" />
              <Texto style={{ flex: 1, textAlign: "center" }} testID="resumen-rango">{t("notificaciones.resumenSemanaDel", { desde: dia(p.desde), hasta: dia(p.hasta) })}</Texto>
              <Boton etiqueta={t("notificaciones.resumenSiguiente")} variante="fantasma" onPress={() => irA(1)} testID="semana-siguiente" />
            </View>
            <Tarjeta testID="resumen-entrenamiento">
              <View style={{ flexDirection: "row", gap: tokens.space3 }}>
                <View style={{ flex: 1 }}>
                  <Texto tamanio="xl" peso="bold" testID="resumen-entrenamientos">{String(p.entrenamientos.valor)}</Texto>
                  <Texto tamanio="xs" tono="muted">{t("notificaciones.resumenEntrenamientos")}</Texto>
                </View>
                <View style={{ flex: 1 }}>
                  <Texto tamanio="xl" peso="bold" testID="resumen-volumen">{formatearPeso(p.volumen.valor, preferencias.unidadPeso)}</Texto>
                  <Texto tamanio="xs" tono="muted">{t("notificaciones.resumenVolumen")}</Texto>
                </View>
              </View>
              <Texto tamanio="sm" tono="muted" testID="resumen-comparacion">{comparacionEntrenamientos(p.entrenamientos.diferencia)}</Texto>
              <Texto tamanio="sm" tono="muted" testID="resumen-volumen-comparacion">
                {p.volumen.porcentaje === null
                  ? t("notificaciones.resumenSinComparar")
                  : p.volumen.porcentaje >= 0
                    ? t("notificaciones.resumenPorcentajeMas", { n: p.volumen.porcentaje })
                    : t("notificaciones.resumenPorcentajeMenos", { n: -p.volumen.porcentaje })}
              </Texto>
            </Tarjeta>
            {p.nutricion ? (
              <Nutricion n={p.nutricion} />
            ) : (
              <Aviso texto={t("notificaciones.resumenSinNutricionTexto")} testID="resumen-sin-nutricion" />
            )}
          </>
        ) : null}
      </ScrollView>
    </PantallaEjercicios>
  );
}
