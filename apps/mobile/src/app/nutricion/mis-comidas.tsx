import { rangoDeFiltro, type FiltroFechas, type MomentoComida } from "@app/shared";
import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, SectionList, useWindowDimensions, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, EstadoCentrado, PantallaEjercicios } from "@/componentes/Ejercicios";
import { ConNutricion, Filtros, HojaFechas, TarjetaComida } from "@/componentes/nutricion/Galeria";
import { Texto } from "@/componentes/Texto";
import { useGaleria, useUrlsDeFotos } from "@/estado/galeria-comidas";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { hoyIso } from "@/lib/fecha";
import { tituloDelDia, type ComidaGaleria } from "@/lib/galeria-comidas";
import { useApariencia } from "@/tema/apariencia";

/** Debajo de este ancho la grilla pasa a una columna (D8). */
const ANCHO_DOS_COLUMNAS = 340;

export default function MisComidas() {
  return (
    <ConNutricion>
      <Galeria />
    </ConNutricion>
  );
}

function enFilas(comidas: readonly ComidaGaleria[], columnas: number): ComidaGaleria[][] {
  const filas: ComidaGaleria[][] = [];
  for (let i = 0; i < comidas.length; i += columnas) filas.push(comidas.slice(i, i + columnas));
  return filas;
}

/** Grilla por día con filtros (C-30, mockup 2, 3 y 9 a 11). */
function Galeria() {
  const { tokens, escala } = useApariencia();
  const { width } = useWindowDimensions();
  const conectado = useHayRed();
  const hoy = hoyIso();
  const [fechas, setFechas] = useState<FiltroFechas>({ tipo: "todas" });
  const [momento, setMomento] = useState<MomentoComida | null>(null);
  const [eligiendoFechas, setEligiendoFechas] = useState(false);
  const galeria = useGaleria({ rango: rangoDeFiltro(fechas, hoy), momento });
  const { urls, renovar } = useUrlsDeFotos(galeria.paginas);
  const columnas = escala >= 1.3 || width < ANCHO_DOS_COLUMNAS ? 1 : 2;

  const filtrando = fechas.tipo !== "todas" || momento !== null;
  const sinDatos = !galeria.data;
  const vacia = !sinDatos && galeria.dias.length === 0;
  const secciones = galeria.dias.map((d) => ({ fecha: d.fecha, data: enFilas(d.comidas, columnas) }));

  const quitarFiltros = () => {
    setFechas({ tipo: "todas" });
    setMomento(null);
  };

  return (
    <PantallaEjercicios testID="pantalla-mis-comidas">
      <BarraNavegacion titulo={t("misComidas.titulo")} respaldo="/nutricion" />
      {/* Sin ninguna comida registrada no hay qué filtrar. */}
      {(sinDatos && !filtrando) || (vacia && !filtrando) ? null : (
        <Filtros fechas={fechas} momento={momento} onFechas={() => setEligiendoFechas(true)} onMomento={setMomento} />
      )}
      {sinDatos ? (
        galeria.error || !conectado ? (
          <EstadoCentrado
            icono={conectado ? "alert-circle-outline" : "wifi-off"}
            titulo={t(conectado ? "misComidas.errorTitulo" : "misComidas.sinConexion")}
            texto={t(conectado ? "misComidas.errorTexto" : "misComidas.sinConexionTexto")}
            testID="galeria-error"
          >
            <Boton etiqueta={t("misComidas.reintentar")} variante="secundario" onPress={() => void galeria.refetch()} testID="reintentar" />
          </EstadoCentrado>
        ) : (
          <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("misComidas.cargando")} />
        )
      ) : vacia ? (
        filtrando ? (
          <EstadoCentrado icono="magnify" titulo={t("misComidas.sinResultadosTitulo")} texto={t("misComidas.sinResultadosTexto")} testID="sin-resultados">
            <Boton etiqueta={t("misComidas.quitarFiltros")} variante="secundario" onPress={quitarFiltros} testID="quitar-filtros" />
          </EstadoCentrado>
        ) : (
          <EstadoCentrado icono="food-apple-outline" titulo={t("misComidas.vacioTitulo")} texto={t("misComidas.vacioTexto")} testID="galeria-vacia">
            <Boton etiqueta={t("misComidas.registrar")} grande onPress={() => router.dismissTo("/nutricion")} testID="registrar-comida" />
          </EstadoCentrado>
        )
      ) : (
        <SectionList
          testID="lista-comidas"
          sections={secciones}
          keyExtractor={(fila) => fila.map((c) => c.id).join()}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingHorizontal: tokens.space4, paddingBottom: tokens.space8 }}
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (galeria.hasNextPage && !galeria.isFetchingNextPage) void galeria.fetchNextPage();
          }}
          ListHeaderComponent={
            !conectado ? (
              <View style={{ gap: tokens.space2, paddingBottom: tokens.space2 }}>
                <Aviso tono="advertencia" titulo={t("misComidas.sinConexion")} texto={t("misComidas.sinConexionTexto")} testID="sin-conexion" />
                <Boton etiqueta={t("misComidas.reintentar")} variante="secundario" onPress={() => void galeria.refetch()} />
              </View>
            ) : undefined
          }
          ListFooterComponent={galeria.isFetchingNextPage ? <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("misComidas.cargandoMas")} /> : undefined}
          renderSectionHeader={({ section }) => {
            const { titulo, detalle } = tituloDelDia(section.fecha, hoy);
            return (
              <View style={{ flexDirection: "row", alignItems: "baseline", flexWrap: "wrap", gap: tokens.space2, paddingTop: tokens.space2, paddingBottom: tokens.space3 }}>
                <Texto tamanio="lg" peso="bold" accessibilityRole="header" testID={`dia-${section.fecha}`}>{titulo}</Texto>
                {detalle ? <Texto tamanio="sm" tono="muted">{detalle}</Texto> : null}
              </View>
            );
          }}
          renderItem={({ item: fila }) => (
            <View style={{ flexDirection: "row", gap: tokens.space3, paddingBottom: tokens.space3 }}>
              {fila.map((c) => (
                <TarjetaComida key={c.id} comida={c} uri={c.foto ? (urls[c.foto.ruta] ?? null) : null} onFalla={renovar} />
              ))}
              {fila.length < columnas ? <View style={{ flex: 1 }} /> : null}
            </View>
          )}
        />
      )}
      {eligiendoFechas ? (
        <HojaFechas
          filtro={fechas}
          hoy={hoy}
          onAplicar={(f) => {
            setFechas(f);
            setEligiendoFechas(false);
          }}
          onCerrar={() => setEligiendoFechas(false)}
        />
      ) : null}
    </PantallaEjercicios>
  );
}
