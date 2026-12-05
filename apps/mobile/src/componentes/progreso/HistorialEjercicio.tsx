import { MaterialCommunityIcons } from "@expo/vector-icons";
import { formatearDuracion, mejorSerie, metricasDeSesion, mostrarDistancia, mostrarPeso, type MetricasDeSesion, type TipoEjercicio } from "@app/shared";
import { useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Aviso, SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { usePreferencias } from "@/estado/preferencias";
import { useProgreso, useProgresoDeEjercicio } from "@/estado/progreso";
import { t } from "@/i18n/t";
import { formatearPeso } from "@/lib/formato";
import { zonaDelTelefono } from "@/lib/progreso";
import { diaYMes, textoDeSerie } from "@/lib/progreso-formato";
import { valorDeRecord } from "@/lib/resumen";
import { useApariencia } from "@/tema/apariencia";
import { etiquetasEspaciadas, GraficoLinea } from "./Graficos";

/** "Tu historial" de la ficha del ejercicio (C-18, US-041; mockups 6 a 8). */

type Metrica = "unoRm" | "peso" | "volumen" | "reps" | "mejorDuracion" | "duracionTotal" | "distancia";

const METRICAS: Record<TipoEjercicio, readonly Metrica[]> = {
  peso_reps: ["unoRm", "peso", "volumen", "reps"],
  peso_corporal_lastre: ["unoRm", "peso", "volumen", "reps"],
  peso_corporal_asistido: ["unoRm", "peso", "volumen", "reps"],
  reps_peso_corporal: ["reps", "volumen"],
  duracion: ["mejorDuracion", "duracionTotal"],
  duracion_peso: ["mejorDuracion", "peso"],
  distancia_duracion: ["distancia", "mejorDuracion"],
  peso_distancia: ["distancia", "peso"],
};

const VALOR: Record<Metrica, (m: MetricasDeSesion) => number | null> = {
  unoRm: (m) => m.mejor1RM,
  peso: (m) => m.mejorPesoKg,
  volumen: (m) => m.volumenKg,
  reps: (m) => m.reps,
  mejorDuracion: (m) => m.mejorDuracionS,
  duracionTotal: (m) => m.duracionTotalS,
  distancia: (m) => m.mejorDistanciaM,
};

const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

function Dato({ etiqueta, valor, acento }: { etiqueta: string; valor: string; acento?: boolean }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        padding: tokens.space3,
        borderRadius: tokens.radiusLg,
        borderWidth: 1,
        borderColor: acento ? tokens.brandAccent : tokens.colorBorder,
        backgroundColor: acento ? tokens.brandAccentSoft : tokens.colorSurface,
      }}
    >
      <Texto tamanio="xs" tono={acento ? "acento" : "muted"} numberOfLines={1}>{etiqueta}</Texto>
      <Texto tamanio="lg" peso="bold" tono={acento ? "acento" : "normal"} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Texto>
    </View>
  );
}

export function HistorialEjercicio({ ejercicioId, tipo }: { ejercicioId: string; tipo: TipoEjercicio }) {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const unidad = preferencias.unidadPeso;
  const zona = zonaDelTelefono();
  const progreso = useProgresoDeEjercicio(ejercicioId);
  const { entrenamientos } = useProgreso();
  const opciones = METRICAS[tipo];
  const [metrica, setMetrica] = useState<Metrica>(opciones[0]!);

  const porSesion = useMemo(
    () => progreso.sesiones.map((s) => ({ sesion: s, metricas: metricasDeSesion(s.tipo, s.series, s.pesoCorporalKg) })),
    [progreso.sesiones],
  );
  const mejor = useMemo(() => mejorSerie(tipo, progreso.sesiones), [tipo, progreso.sesiones]);
  const titulos = useMemo(() => new Map(entrenamientos.map((e) => [e.id, e.titulo])), [entrenamientos]);

  if (progreso.cargando) {
    return (
      <Tarjeta>
        <Texto peso="bold" accessibilityRole="header">{t("fichaEjercicio.historial")}</Texto>
        <ActivityIndicator accessibilityLabel={t("progreso.cargando")} color={tokens.brandAccentText} />
      </Tarjeta>
    );
  }

  if (porSesion.length === 0) {
    return (
      <Tarjeta testID="historial-vacio">
        <Texto peso="bold" accessibilityRole="header">{t("fichaEjercicio.historial")}</Texto>
        {progreso.origen === "error" ? <Aviso tono="error" texto={t("historial.error")} /> : null}
        <View style={{ flexDirection: "row", gap: tokens.space3, alignItems: "center" }}>
          <MaterialCommunityIcons name="history" size={22} color={tokens.colorTextMuted} />
          <Texto tamanio="sm" tono="muted" style={{ flexShrink: 1 }}>{t("fichaEjercicio.historialVacio")}</Texto>
        </View>
      </Tarjeta>
    );
  }

  const maximo = (f: (m: MetricasDeSesion) => number | null) => {
    const valores = porSesion.map((x) => f(x.metricas)).filter((v): v is number => v != null);
    return valores.length ? Math.max(...valores) : null;
  };
  const peso = (kg: number | null) => (kg == null ? "—" : formatearPeso(kg, unidad));
  const serieMejor = mejor ? textoDeSerie(tipo, mejor.serie, unidad).replace(` ${t(`unidades.${unidad}`)}`, "") : "—";

  let datos: { etiqueta: string; valor: string; acento?: boolean }[];
  if (opciones.includes("unoRm")) {
    datos = [
      { etiqueta: t("historial.mejorPeso"), valor: peso(maximo((m) => m.mejorPesoKg)) },
      { etiqueta: t("historial.mejorSerie"), valor: serieMejor },
      { etiqueta: t("historial.unoRm"), valor: peso(maximo((m) => m.mejor1RM)), acento: true },
    ];
  } else if (tipo === "reps_peso_corporal") {
    datos = [
      { etiqueta: t("historial.mejorReps"), valor: String(maximo((m) => (m.mejorSerie?.reps ?? null)) ?? "—"), acento: true },
      { etiqueta: t("historial.sesiones"), valor: String(porSesion.length) },
    ];
  } else if (opciones[0] === "distancia") {
    const d = maximo((m) => m.mejorDistanciaM);
    datos = [
      { etiqueta: t("historial.mejorDistancia"), valor: d == null ? "—" : t("resumen.km", { n: decimal.format(mostrarDistancia(d)) }), acento: true },
      { etiqueta: t("historial.sesiones"), valor: String(porSesion.length) },
    ];
  } else {
    const d = maximo((m) => m.mejorDuracionS);
    datos = [
      { etiqueta: t("historial.mejorDuracion"), valor: d == null ? "—" : formatearDuracion(d), acento: true },
      { etiqueta: t("historial.sesiones"), valor: String(porSesion.length) },
    ];
  }

  // Evolución: un punto por sesión con valor para la métrica elegida.
  const puntos = porSesion.flatMap((x) => {
    const v = VALOR[metrica](x.metricas);
    return v == null ? [] : [{ v, inicio: x.sesion.inicio }];
  });
  const esPeso = metrica === "unoRm" || metrica === "peso" || metrica === "volumen";
  const mostrar = (v: number) => (esPeso ? mostrarPeso(v, unidad) : metrica === "distancia" ? mostrarDistancia(v) : v);
  const formato = (v: number) =>
    metrica === "mejorDuracion" || metrica === "duracionTotal" ? formatearDuracion(v) : decimal.format(mostrar(v));
  const valores = puntos.map((p) => p.v);
  // Récord en el gráfico: cada punto que supera a todos los anteriores.
  const resaltados = valores.map((v, i) => valores.slice(0, i).every((w) => v > w));
  const etiquetaMetrica = t(`historial.metricas.${metrica}`);
  const conUnidad = (v: number) => (esPeso ? formatearPeso(v, unidad) : metrica === "distancia" ? t("resumen.km", { n: decimal.format(mostrarDistancia(v)) }) : formato(v));
  const descripcion = puntos.length
    ? t("historial.grafico", {
        metrica: etiquetaMetrica,
        desde: conUnidad(valores[0]!),
        fechaDesde: diaYMes(puntos[0]!.inicio, zona),
        hasta: conUnidad(valores.at(-1)!),
        fechaHasta: diaYMes(puntos.at(-1)!.inicio, zona),
      })
    : etiquetaMetrica;

  const ultimas = [...porSesion].reverse().slice(0, 3);
  const records = [...progreso.records].sort((a, b) => Date.parse(b.logradoEn) - Date.parse(a.logradoEn));

  return (
    <View style={{ gap: tokens.space4 }}>
      <Tarjeta testID="historial-ejercicio">
        <Texto peso="bold" accessibilityRole="header">{t("fichaEjercicio.historial")}</Texto>
        {progreso.origen === "sin_conexion" ? <Aviso tono="advertencia" texto={t("historial.sinConexion")} /> : null}
        {progreso.origen === "error" ? <Aviso tono="error" texto={t("historial.error")} /> : null}
        <View style={{ flexDirection: "row", gap: tokens.space2 }}>
          {datos.map((d) => (
            <Dato key={d.etiqueta} {...d} />
          ))}
        </View>
        {opciones.length > 1 ? (
          <SelectorSegmentado
            etiqueta={t("historial.metrica")}
            opciones={opciones.map((o) => ({ valor: o, etiqueta: t(`historial.metricas.${o}`) }))}
            seleccionado={metrica}
            onCambio={setMetrica}
          />
        ) : null}
        {puntos.length > 1 ? (
          <GraficoLinea
            valores={valores}
            etiquetas={etiquetasEspaciadas(puntos.map((p) => diaYMes(p.inicio, zona)), Math.max(1, Math.ceil(puntos.length / 4)))}
            formatoEje={formato}
            formatoValor={formato}
            resaltados={resaltados}
            descripcion={descripcion}
            testID="grafico-evolucion"
          />
        ) : (
          <Texto tamanio="sm" tono="muted">{t("historial.unaSesion")}</Texto>
        )}
        {opciones.includes("unoRm") ? <Texto tamanio="xs" tono="muted">{t("historial.notaEpley")}</Texto> : null}
        {progreso.origen === "error" ? <Boton etiqueta={t("progreso.reintentar")} variante="secundario" onPress={progreso.reintentar} /> : null}
      </Tarjeta>

      <Tarjeta testID="records-ejercicio">
        <Texto peso="bold" accessibilityRole="header">{t("historial.records")}</Texto>
        {records.length === 0 ? (
          <Texto tamanio="sm" tono="muted">{t("historial.sinRecords")}</Texto>
        ) : (
          records.map((r) => (
            <View key={r.tipo} style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchMin }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
                <MaterialCommunityIcons name="trophy-outline" size={18} color={tokens.brandAccentText} />
              </View>
              <View style={{ flex: 1 }}>
                <Texto peso="semibold">{t(`resumen.tipoRecord.${r.tipo}`)}</Texto>
                <Texto tamanio="xs" tono="muted">
                  {diaYMes(r.logradoEn, zona)}
                  {r.pesoKg != null && r.reps != null && r.tipo !== "mayor_volumen_serie" ? ` · ${textoDeSerie(tipo, { pesoKg: r.pesoKg, reps: r.reps }, unidad)}` : ""}
                </Texto>
              </View>
              <Texto peso="bold">{valorDeRecord(r.tipo, r.valor, unidad)}</Texto>
            </View>
          ))
        )}
      </Tarjeta>

      <Tarjeta testID="ultimas-sesiones">
        <Texto peso="bold" accessibilityRole="header">{t("historial.ultimasSesiones")}</Texto>
        {ultimas.map(({ sesion, metricas }) => (
          <View key={sesion.entrenamientoId} style={{ gap: tokens.space1, paddingVertical: tokens.space2, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: tokens.space2 }}>
              <Texto tamanio="sm" peso="semibold" style={{ flexShrink: 1 }}>
                {t("historial.sesion", { fecha: diaYMes(sesion.inicio, zona), titulo: titulos.get(sesion.entrenamientoId) ?? "" }).replace(/ · $/, "")}
              </Texto>
              {metricas.volumenKg != null ? <Texto tamanio="xs" tono="muted">{formatearPeso(metricas.volumenKg, unidad)}</Texto> : null}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space1 }}>
              {sesion.series.map((s, i) => {
                const destacada = s === metricas.mejorSerie;
                return (
                  <View key={i} style={{ paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusSm, backgroundColor: destacada ? tokens.brandAccentSoft : tokens.colorSurface2 }}>
                    <Texto tamanio="xs" peso={destacada ? "bold" : "regular"} tono={destacada ? "acento" : "normal"}>
                      {textoDeSerie(tipo, s, unidad).replace(` ${t(`unidades.${unidad}`)}`, "")}
                    </Texto>
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </Tarjeta>
    </View>
  );
}
