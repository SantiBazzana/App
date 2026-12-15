import { MaterialCommunityIcons } from "@expo/vector-icons";
import { diasEntrenados, fechaDeDia, fechaLocal, lunesDeSemana, metricasPorSemana, mostrarPeso, semanaLocal } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { Aviso, EstadoVacio, FilaLista, Lista, SelectorSegmentado, Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios } from "@/componentes/Ejercicios";
import { TarjetaCuerpo } from "@/componentes/cuerpo/Tarjeta";
import { Calendario, nombreDelDia } from "@/componentes/progreso/Calendario";
import { etiquetasEspaciadas, GraficoBarras } from "@/componentes/progreso/Graficos";
import { MapaMuscular } from "@/componentes/progreso/MapaMuscular";
import { Texto } from "@/componentes/Texto";
import { usePreferencias } from "@/estado/preferencias";
import { useInfoEjercicios, useProgreso } from "@/estado/progreso";
import { tituloSesionVacia, useEmpezarSesion } from "@/estado/sesion-en-vivo";
import { t } from "@/i18n/t";
import { mesDe, sumarMeses, type Mes } from "@/lib/calendario";
import { ejerciciosEntrenados, estaSemana, musculosDeLaSemana, zonaDelTelefono } from "@/lib/progreso";
import { cuandoFue, duracionLegible, valorSemanal, type MetricaSemanal } from "@/lib/progreso-formato";
import { useApariencia } from "@/tema/apariencia";

/** Pantalla de progreso del socio (C-18, US-040/US-042; mockups 1 a 5 y 9 a 11). */

type Periodo = 13 | 26 | 52;

const entero = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const diaMes = (fecha: string) => `${Number(fecha.slice(8, 10))}/${Number(fecha.slice(5, 7))}`;

function Total({ valor, etiqueta, testID }: { valor: string; etiqueta: string; testID?: string }) {
  return (
    <View style={{ flex: 1 }} testID={testID}>
      <Texto tamanio="2xl" peso="bold">{valor}</Texto>
      <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
    </View>
  );
}

export default function PantallaProgreso() {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const unidad = preferencias.unidadPeso;
  const zona = zonaDelTelefono();
  const [ahora] = useState(() => new Date());
  const hoy = fechaLocal(ahora, zona);
  const { entrenamientos, origen, reintentar } = useProgreso();
  const sesionNueva = useEmpezarSesion();

  const [metrica, setMetrica] = useState<MetricaSemanal>("volumen");
  const [periodo, setPeriodo] = useState<Periodo>(13);
  const [mes, setMes] = useState<Mes>(mesDe(hoy));
  const [dia, setDia] = useState<string | null>(null);
  const [semana, setSemana] = useState(0);

  const ejercicios = ejerciciosEntrenados(entrenamientos);
  const info = useInfoEjercicios(ejercicios.map((e) => e.ejercicioId));
  const porSemana = metricasPorSemana(entrenamientos, ahora, zona, periodo);
  const dias = diasEntrenados(entrenamientos, zona);
  const musculos = musculosDeLaSemana(entrenamientos, info, ahora, zona, semana);

  const barra = (
    <BarraNavegacion titulo={t("progreso.titulo")} respaldo="/inicio" />
  );

  if (origen === "cargando" && entrenamientos.length === 0) {
    return (
      <PantallaEjercicios testID="pantalla-progreso">
        {barra}
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <ActivityIndicator accessibilityLabel={t("progreso.cargando")} color={tokens.brandAccentText} />
        </View>
      </PantallaEjercicios>
    );
  }

  const avisos = (
    <>
      {origen === "sin_conexion" ? (
        <Aviso tono="advertencia" titulo={t("progreso.sinConexionTitulo")} texto={t("progreso.sinConexionTexto")} testID="aviso-sin-conexion" />
      ) : null}
      {origen === "error" ? (
        <View style={{ gap: tokens.space2 }}>
          <Aviso tono="error" titulo={t("progreso.errorTitulo")} texto={t("progreso.errorTexto")} testID="aviso-error" />
          <Boton etiqueta={t("progreso.reintentar")} variante="secundario" onPress={reintentar} testID="reintentar" />
        </View>
      ) : null}
    </>
  );

  if (entrenamientos.length === 0) {
    return (
      <PantallaEjercicios testID="pantalla-progreso">
        {barra}
        <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
          {avisos}
          <TarjetaCuerpo />
          <EstadoVacio
            icono={<MaterialCommunityIcons name="chart-line" size={28} color={tokens.brandAccentText} />}
            titulo={t("progreso.vacioTitulo")}
            texto={t("progreso.vacioTexto")}
          >
            <Boton
              etiqueta={t("inicio.empezar")}
              grande
              disabled={!sesionNueva.disponible}
              onPress={() => sesionNueva.empezar({ titulo: tituloSesionVacia() })}
              testID="empezar-progreso"
            />
          </EstadoVacio>
        </ScrollView>
        {sesionNueva.dialogo}
      </PantallaEjercicios>
    );
  }

  // Totales y racha.
  const { racha } = estaSemana(entrenamientos, ahora, zona);

  // Gráfico semanal.
  const valorDe = (m: (typeof porSemana)[number]) => (metrica === "duracion" ? m.duracionS : metrica === "volumen" ? m.volumenKg : m.reps);
  const valores = porSemana.map(valorDe);
  const total = valores.reduce((a, b) => a + b, 0);
  const promedio = total / periodo;
  const formatoEje = (v: number) =>
    metrica === "duracion" ? t("progreso.horasEje", { h: entero.format(v / 3600) }) : entero.format(metrica === "volumen" ? mostrarPeso(v, unidad) : v);
  const formatoValor = (v: number) => valorSemanal(metrica, v, unidad);
  const etiquetaMetrica = t(`progreso.metricas.${metrica}`);

  // Calendario.
  const primerMes = mesDe(fechaLocal(new Date(entrenamientos[0]!.inicio), zona));
  const ultimoMes = mesDe(hoy);
  const delDia = dia ? entrenamientos.filter((e) => fechaLocal(new Date(e.inicio), zona) === dia) : [];
  const hora = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zona });

  // Mapa muscular.
  const indiceSemana = semanaLocal(ahora, zona) + semana;
  const desde = diaMes(lunesDeSemana(indiceSemana));
  const hasta = diaMes(fechaDeDia(indiceSemana * 7 - 3 + 6));
  const primeraSemana = semanaLocal(new Date(entrenamientos[0]!.inicio), zona) - semanaLocal(ahora, zona);

  return (
    <PantallaEjercicios testID="pantalla-progreso">
      {barra}
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space8 }}>
        {avisos}

        <TarjetaCuerpo />

        <Tarjeta>
          <View style={{ flexDirection: "row", gap: tokens.space3 }}>
            <Total valor={entero.format(entrenamientos.length)} etiqueta={t("progreso.entrenamientos")} testID="total-entrenamientos" />
            <Total
              valor={entero.format(racha)}
              etiqueta={`${t("progreso.racha")} · ${t(racha === 1 ? "progreso.semana" : "progreso.semanas")}`}
              testID="total-racha"
            />
          </View>
        </Tarjeta>

        <Tarjeta testID="tarjeta-semanal">
          <SelectorSegmentado
            etiqueta={t("progreso.metrica")}
            opciones={(["duracion", "volumen", "reps"] as const).map((v) => ({ valor: v, etiqueta: t(`progreso.metricas.${v}`) }))}
            seleccionado={metrica}
            onCambio={setMetrica}
          />
          <View style={{ flexDirection: "row", gap: tokens.space3 }}>
            <View style={{ flex: 1 }}>
              <Texto tamanio="xs" tono="muted">{t("progreso.total")}</Texto>
              <Texto tamanio="lg" peso="bold" testID="total-periodo">{formatoValor(total)}</Texto>
            </View>
            <View style={{ flex: 1 }}>
              <Texto tamanio="xs" tono="muted">{t("progreso.promedio")}</Texto>
              <Texto tamanio="lg" peso="bold">
                {formatoValor(promedio)}
                <Texto tamanio="xs" tono="muted">{t("progreso.porSemana")}</Texto>
              </Texto>
            </View>
          </View>
          <GraficoBarras
            valores={valores}
            etiquetas={etiquetasEspaciadas(porSemana.map((s) => diaMes(s.lunes)), periodo === 13 ? 4 : periodo === 26 ? 8 : 13)}
            formatoEje={formatoEje}
            formatoValor={formatoValor}
            descripcion={t("progreso.graficoSemanal", { metrica: etiquetaMetrica, n: periodo, total: formatoValor(total), promedio: formatoValor(promedio) })}
            testID="grafico-semanal"
          />
          <SelectorSegmentado
            etiqueta={t("progreso.periodo")}
            opciones={([13, 26, 52] as const).map((v) => ({ valor: v, etiqueta: t(`progreso.periodos.${v}`) }))}
            seleccionado={periodo}
            onCambio={setPeriodo}
          />
        </Tarjeta>

        <Tarjeta testID="tarjeta-calendario">
          <Calendario
            mes={mes}
            primerMes={primerMes}
            ultimoMes={ultimoMes}
            dias={dias}
            hoy={hoy}
            seleccionado={dia}
            onCambiarMes={(d) => {
              setMes((m) => sumarMeses(m, d));
              setDia(null);
            }}
            onElegir={(f) => setDia((actual) => (actual === f ? null : f))}
          />
          {dia ? (
            <View style={{ gap: tokens.space2 }} testID="entrenos-del-dia">
              <Texto peso="semibold">{nombreDelDia(dia)}</Texto>
              <Lista>
                {delDia.map((e, i) => (
                  <FilaLista
                    key={e.id}
                    primera={i === 0}
                    titulo={e.titulo}
                    subtitulo={t("progreso.filaDelDia", {
                      hora: hora.format(new Date(e.inicio)),
                      duracion: duracionLegible(e.duracionS),
                      volumen: e.volumenKg > 0 ? valorSemanal("volumen", e.volumenKg, unidad) : t("progreso.sinVolumen"),
                    })}
                  />
                ))}
              </Lista>
            </View>
          ) : (
            <Texto tamanio="sm" tono="muted">{t("progreso.tocaUnDia")}</Texto>
          )}
        </Tarjeta>

        <Tarjeta testID="tarjeta-musculos">
          <Texto peso="bold" accessibilityRole="header">{t("progreso.musculos")}</Texto>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <BotonIcono icono="chevron-left" etiqueta={t("progreso.semanaAnterior")} disabled={semana <= Math.min(0, primeraSemana)} onPress={() => setSemana((s) => s - 1)} testID="semana-anterior" />
            <Texto tamanio="sm" tono="muted" testID="titulo-semana">
              {t(semana === 0 ? "progreso.estaSemana" : "progreso.semanaDel", { desde, hasta })}
            </Texto>
            <BotonIcono icono="chevron-right" etiqueta={t("progreso.semanaSiguiente")} disabled={semana >= 0} onPress={() => setSemana((s) => s + 1)} testID="semana-siguiente" />
          </View>
          <MapaMuscular musculos={musculos} />
        </Tarjeta>

        <View style={{ gap: tokens.space2 }}>
          <Texto peso="bold" accessibilityRole="header">{t("progreso.tusEjercicios")}</Texto>
          <Lista>
            {ejercicios.map((e, i) => (
              <FilaLista
                key={e.ejercicioId}
                primera={i === 0}
                titulo={info.get(e.ejercicioId)?.nombre ?? "—"}
                subtitulo={t(e.sesiones === 1 ? "progreso.ultimaVezUna" : "progreso.ultimaVez", { fecha: cuandoFue(e.ultimaVez, ahora, zona), n: e.sesiones })}
                onPress={() => router.push({ pathname: "/ejercicios/[id]", params: { id: e.ejercicioId } })}
                testID={`ejercicio-${e.ejercicioId}`}
              />
            ))}
          </Lista>
        </View>
      </ScrollView>
      {sesionNueva.dialogo}
    </PantallaEjercicios>
  );
}
