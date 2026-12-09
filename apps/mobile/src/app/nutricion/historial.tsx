import { MaterialCommunityIcons } from "@expo/vector-icons";
import { periodoAnterior, periodoSiguiente, type PeriodoHistorial } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, EstadoCentrado, PantallaEjercicios } from "@/componentes/Ejercicios";
import { GraficoHistorial } from "@/componentes/nutricion/Historial";
import { Texto } from "@/componentes/Texto";
import { periodoDe, useHistorialNutricion } from "@/estado/comidas-guardadas";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal } from "@/lib/diario";
import { hoyIso, sumarDias } from "@/lib/fecha";
import { etiquetasDelEje, textoDia, textoRango, tituloPeriodo } from "@/lib/historial-nutricion";
import { useApariencia } from "@/tema/apariencia";

/** Historial nutricional por semana o mes contra la meta (C-53, design D5, mockup 12 a 16). */
export default function HistorialNutricion() {
  const { tokens } = useApariencia();
  const conectado = useHayRed();
  const [periodo, setPeriodo] = useState<PeriodoHistorial>(() => periodoDe("semana", hoyIso()));
  const h = useHistorialNutricion(periodo);
  const { resumen } = h;
  const titulo = tituloPeriodo(periodo, h.actual, h.anteriorAlActual);
  const subtitulo = periodo.tipo === "semana" && (periodo.desde === h.actual.desde || periodo.desde === h.anteriorAlActual.desde) ? textoRango(periodo) : null;
  const semana = periodo.tipo === "semana";
  // El gráfico muestra el período entero (mockup 12 y 13): los días que todavía no llegaron quedan vacíos.
  const fechas: string[] = [];
  for (let f = periodo.desde; f <= periodo.hasta; f = sumarDias(f, 1)) fechas.push(f);
  const filaDe = new Map(resumen.filas.map((f) => [f.fecha, f]));
  const barras = fechas.map((fecha) => {
    const f = filaDe.get(fecha);
    return { kcal: f?.kcal ?? 0, metaKcal: f?.metaKcal ?? null, conRegistro: f?.conRegistro ?? false, esHoy: fecha === h.hoy };
  });
  const sinDatos = !h.cargando && !h.error && resumen.diasConRegistro === 0;

  return (
    <PantallaEjercicios testID="pantalla-historial-nutricion">
      <BarraNavegacion titulo={t("historialNutricion.titulo")} respaldo="/nutricion" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space8 }}>
        <SelectorSegmentado
          etiqueta={t("historialNutricion.titulo")}
          opciones={[
            { valor: "semana", etiqueta: t("historialNutricion.semana") },
            { valor: "mes", etiqueta: t("historialNutricion.mes") },
          ]}
          seleccionado={periodo.tipo}
          onCambio={(tipo) => setPeriodo(periodoDe(tipo, hoyIso()))}
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space2 }}>
          <BotonIcono
            icono="chevron-left"
            etiqueta={t(semana ? "historialNutricion.semanaAnterior" : "historialNutricion.mesAnterior")}
            onPress={() => setPeriodo(periodoAnterior(periodo))}
            testID="periodo-anterior"
          />
          <View style={{ flex: 1, alignItems: "center" }}>
            <Texto peso="bold" centrado accessibilityRole="header" testID="titulo-periodo">{titulo}</Texto>
            {subtitulo ? <Texto tamanio="xs" tono="muted" centrado>{subtitulo}</Texto> : null}
          </View>
          <BotonIcono
            icono="chevron-right"
            etiqueta={t(semana ? "historialNutricion.semanaSiguiente" : "historialNutricion.mesSiguiente")}
            disabled={h.esActual}
            onPress={() => setPeriodo(periodoSiguiente(periodo))}
            testID="periodo-siguiente"
          />
        </View>

        {h.error ? (
          <EstadoCentrado
            icono={conectado ? "alert-circle-outline" : "wifi-off"}
            titulo={conectado ? t("historialNutricion.error") : t("historialNutricion.sinConexion")}
            texto={conectado ? "" : t("historialNutricion.sinConexionTexto")}
            testID="historial-error"
          >
            <Boton etiqueta={t("historialNutricion.reintentar")} variante="secundario" onPress={h.reintentar} />
          </EstadoCentrado>
        ) : sinDatos ? (
          <EstadoCentrado
            icono="chart-bar"
            titulo={t(semana ? "historialNutricion.vacioTituloSemana" : "historialNutricion.vacioTituloMes")}
            texto={t("historialNutricion.vacioTexto")}
            testID="historial-vacio"
          />
        ) : h.cargando ? null : (
          <>
            <Tarjeta style={{ gap: tokens.space3 }} testID="promedio-historial">
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: tokens.space2 }}>
                <Texto tamanio="xs" peso="semibold" tono="subtle" mayusculas>{t("historialNutricion.promedioPorDia")}</Texto>
                <Texto tamanio="xs" tono="muted" testID="dias-con-registro">
                  {resumen.diasConRegistro === 1
                    ? t("historialNutricion.unDiaConRegistro", { m: resumen.diasTranscurridos })
                    : t("historialNutricion.diasConRegistro", { n: resumen.diasConRegistro, m: resumen.diasTranscurridos })}
                </Texto>
              </View>
              {resumen.promedio ? (
                <>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space2 }}>
                    <Texto tamanio="2xl" peso="bold" testID="promedio-kcal">{formatoKcal(resumen.promedio.kcal)}</Texto>
                    <Texto tamanio="sm" tono="muted">
                      {resumen.promedio.metaKcal !== null
                        ? t("historialNutricion.kcalYMeta", { meta: formatoKcal(resumen.promedio.metaKcal) })
                        : t("historialNutricion.kcalSinMeta")}
                    </Texto>
                  </View>
                  <View style={{ flexDirection: "row", gap: tokens.space2 }}>
                    <Macro color={tokens.macroProtein} etiqueta={t("metas.proteinas")} valor={resumen.promedio.proteinasG} />
                    <Macro color={tokens.macroCarbs} etiqueta={t("metas.carbohidratos")} valor={resumen.promedio.carbohidratosG} />
                    <Macro color={tokens.macroFat} etiqueta={t("metas.grasas")} valor={resumen.promedio.grasasG} />
                  </View>
                </>
              ) : null}
            </Tarjeta>

            <Tarjeta style={{ gap: tokens.space2 }}>
              <GraficoHistorial
                barras={barras}
                etiquetas={etiquetasDelEje(periodo, fechas)}
                descripcion={t("historialNutricion.graficoDescripcion", { kcal: formatoKcal(resumen.promedio?.kcal ?? 0) })}
                testID="grafico-historial"
              />
              <View style={{ flexDirection: "row", gap: tokens.space4, flexWrap: "wrap" }}>
                <Leyenda color={tokens.brandAccent} texto={t("historialNutricion.consumido")} />
                <Leyenda color={tokens.colorText} texto={t("historialNutricion.metaDelDia")} linea />
              </View>
            </Tarjeta>

            <View style={{ borderWidth: 1, borderColor: tokens.colorBorder, borderRadius: tokens.radiusLg, overflow: "hidden", backgroundColor: tokens.colorSurface }} testID="dias-historial">
              {[...resumen.filas].reverse().map((f, i) => {
                const dia = f.fecha === h.hoy ? t("historialNutricion.hoyDia", { dia: textoDia(f.fecha) }) : textoDia(f.fecha);
                const detalle = [
                  h.hayMetasDistintas ? t(f.huboEntreno ? "historialNutricion.diaEntreno" : "historialNutricion.diaDescanso") : null,
                  f.conRegistro ? null : t("historialNutricion.sinRegistroDia"),
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <Pressable
                    key={f.fecha}
                    accessibilityRole="button"
                    accessibilityLabel={t("historialNutricion.abrirDia", { dia })}
                    onPress={() => router.navigate({ pathname: "/nutricion", params: { fecha: f.fecha } })}
                    testID={`dia-${f.fecha}`}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: tokens.space3,
                      minHeight: tokens.touchPrimary,
                      paddingVertical: tokens.space2,
                      paddingHorizontal: tokens.space4,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: tokens.colorBorder,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Texto tamanio="sm" peso="semibold">{dia}</Texto>
                      {detalle ? <Texto tamanio="xs" tono="muted">{detalle}</Texto> : null}
                    </View>
                    {f.conRegistro ? (
                      <View style={{ alignItems: "flex-end" }}>
                        <Texto tamanio="sm" peso="bold">{formatoKcal(f.kcal)}</Texto>
                        {f.metaKcal !== null ? (
                          <Texto tamanio="xs" tono="muted">{t("historialNutricion.deMeta", { meta: formatoKcal(f.metaKcal) })}</Texto>
                        ) : null}
                      </View>
                    ) : null}
                    <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.colorTextSubtle} />
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>
    </PantallaEjercicios>
  );
}

function Macro({ color, etiqueta, valor }: { color: string; etiqueta: string; valor: number }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flex: 1, minWidth: 0, gap: tokens.space1, padding: tokens.space2, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2 }}>
      <Texto tamanio="xs" tono="muted" numberOfLines={1}>{etiqueta}</Texto>
      <Texto peso="bold">{`${formatoDecimal(valor)}${t("diario.gramos")}`}</Texto>
      <View style={{ height: 3, borderRadius: 2, backgroundColor: color }} />
    </View>
  );
}

function Leyenda({ color, texto, linea = false }: { color: string; texto: string; linea?: boolean }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1 }}>
      <View style={{ width: linea ? 12 : 10, height: linea ? 2 : 10, borderRadius: 2, backgroundColor: color }} />
      <Texto tamanio="xs" tono="muted">{texto}</Texto>
    </View>
  );
}
