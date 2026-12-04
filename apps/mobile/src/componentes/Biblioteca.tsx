import { MaterialCommunityIcons } from "@expo/vector-icons";
import { EQUIPAMIENTOS, etiquetas, MUSCULOS, type Equipamiento, type Musculo } from "@app/shared";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Platform, Pressable, TextInput, View, type TextStyle } from "react-native";
import { Aviso, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import {
  BarraNavegacion,
  BotonIcono,
  ChipFiltro,
  ChipOpcion,
  EstadoCentrado,
  FilaEjercicio,
  Hoja,
  PantallaEjercicios,
} from "@/componentes/Ejercicios";
import { BotonTexto } from "@/componentes/EditorRutina";
import { Texto } from "@/componentes/Texto";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { useBuscarEjercicios, useContextoEjercicios } from "@/estado/ejercicios";
import { t } from "@/i18n/t";
import { codigoDeError, type Ejercicio } from "@/lib/ejercicios";
import { coincide, conLetras, etiquetaFiltro, resaltar, type ItemLista } from "@/lib/lista-ejercicios";
import type { EjercicioSinConexion } from "@/offline/cache-catalogo";
import { useApariencia } from "@/tema/apariencia";

/** Modo selección (C-13): elegir varios ejercicios para una rutina; C-16 lo usa para la sesión. */
export interface SeleccionEjercicios {
  elegidos: readonly { id: string }[];
  alternar: (ejercicio: Ejercicio) => void;
  onCancelar: () => void;
  onAgregar: () => void;
  /** C-16: título y botón propios (por ejemplo, "Reemplazar ejercicio"). */
  titulo?: string;
  etiquetaAgregar?: (n: number) => string;
  /** C-16 (D9): sin conexión, los ejercicios guardados en el teléfono, filtrados por la búsqueda. */
  guardados?: { ejercicios: readonly EjercicioSinConexion[]; alternar: (ejercicio: EjercicioSinConexion) => void };
}

/** Un ejercicio guardado en el teléfono (sin conexión), como casilla. */
function FilaGuardado({ ejercicio, busqueda, elegido, onPress }: { ejercicio: EjercicioSinConexion; busqueda: string; elegido: boolean; onPress: () => void }) {
  const { tokens } = useApariencia();
  const musculo = etiquetas.musculo[ejercicio.musculoPrimario];
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: elegido }}
      accessibilityLabel={`${ejercicio.nombre}, ${musculo}`}
      onPress={onPress}
      testID={`guardado-${ejercicio.id}`}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary + tokens.space2,
        paddingHorizontal: tokens.space4,
        paddingVertical: tokens.space2,
        backgroundColor: pressed ? tokens.colorSurface2 : tokens.colorSurface,
        borderTopWidth: 1,
        borderTopColor: tokens.colorBorder,
      })}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: tokens.brandAccentSoft, alignItems: "center", justifyContent: "center" }}>
        <Texto peso="bold" tono="acento">{musculo.charAt(0)}</Texto>
      </View>
      <View style={{ flex: 1 }}>
        <Texto peso="semibold" numberOfLines={2}>
          {resaltar(ejercicio.nombre, busqueda).map((tramo, i) =>
            tramo.marcado ? (
              <Texto key={i} peso="bold" tono="acento">{tramo.texto}</Texto>
            ) : (
              tramo.texto
            ),
          )}
        </Texto>
        <Texto tamanio="sm" tono="muted" numberOfLines={1}>{musculo}</Texto>
      </View>
      <MaterialCommunityIcons name={elegido ? "check-circle" : "circle-outline"} size={24} color={elegido ? tokens.brandAccentText : tokens.colorTextMuted} />
    </Pressable>
  );
}

const SIN_CONTORNO_WEB = { outlineStyle: "none", outlineWidth: 0 } as unknown as TextStyle;

type Hojas = "equipamiento" | "musculo" | null;

/** Biblioteca de ejercicios (C-11 D2); con `seleccion`, la misma lista para elegir ejercicios de una rutina (C-13 D2). */
export function PantallaBiblioteca({ seleccion }: { seleccion?: SeleccionEjercicios }) {
  const { tokens, texto: tamanios } = useApariencia();
  const { nombre: nombreCadena } = useCadenaDeLaApp();
  const { soloLectura } = useContextoEjercicios();
  const [texto, setTexto] = useState("");
  const [equipamientos, setEquipamientos] = useState<Equipamiento[]>([]);
  const [musculos, setMusculos] = useState<Musculo[]>([]);
  const [hoja, setHoja] = useState<Hojas>(null);
  const [borrador, setBorrador] = useState<string[]>([]);

  const consulta = useBuscarEjercicios(texto, equipamientos, musculos);
  const ejercicios = useMemo(() => consulta.data?.pages.flat() ?? [], [consulta.data]);
  const conFiltros = equipamientos.length > 0 || musculos.length > 0;
  const buscando = texto.trim().length > 0;
  const items: ItemLista<Ejercicio>[] = useMemo(
    () => (buscando || conFiltros ? ejercicios.map((ejercicio) => ({ tipo: "ejercicio", ejercicio })) : conLetras(ejercicios)),
    [ejercicios, buscando, conFiltros],
  );

  const abrirHoja = (cual: Exclude<Hojas, null>) => {
    setBorrador(cual === "equipamiento" ? equipamientos : musculos);
    setHoja(cual);
  };
  const alternar = (valor: string) => setBorrador((b) => (b.includes(valor) ? b.filter((v) => v !== valor) : [...b, valor]));
  const aplicar = () => {
    if (hoja === "equipamiento") setEquipamientos(EQUIPAMIENTOS.filter((e) => borrador.includes(e)));
    if (hoja === "musculo") setMusculos(MUSCULOS.filter((m) => borrador.includes(m)));
    setHoja(null);
  };
  const crear = (nombre?: string) =>
    router.push(nombre ? { pathname: "/ejercicios/nuevo", params: { nombre } } : "/ejercicios/nuevo");

  const error = consulta.isError ? codigoDeError(consulta.error) : null;
  const total = ejercicios.length;
  const textoCantidad =
    consulta.hasNextPage ? t("ejercicios.cantidadMas", { n: total }) : total === 1 ? t("ejercicios.cantidadUno") : t("ejercicios.cantidad", { n: total });

  const cabecera = (
    <View style={{ gap: tokens.space3, paddingBottom: tokens.space2 }}>
      {soloLectura ? (
        <Aviso tono="advertencia" titulo={t("ejercicios.suspendidoTitulo")} texto={t("ejercicios.suspendidoTexto", { cadena: nombreCadena })} testID="ejercicios-suspendido" />
      ) : null}
      {buscando || conFiltros ? (
        consulta.isSuccess && total > 0 ? <Texto tamanio="sm" tono="muted" testID="cantidad">{textoCantidad}</Texto> : null
      ) : (
        <>
          <EtiquetaSeccion>{t("ejercicios.recientes")}</EtiquetaSeccion>
          <View style={{ padding: tokens.space4, borderRadius: tokens.radiusLg, borderWidth: 1, borderStyle: "dashed", borderColor: tokens.colorBorderStrong }}>
            <Texto tamanio="sm" tono="muted" centrado>{t("ejercicios.recientesVacio")}</Texto>
          </View>
          <EtiquetaSeccion>{t("ejercicios.todos")}</EtiquetaSeccion>
        </>
      )}
    </View>
  );

  const guardados = seleccion?.guardados;
  const vacio = consulta.isPending ? (
    <ActivityIndicator style={{ marginTop: tokens.space8 }} color={tokens.brandAccentText} />
  ) : error === "SIN_CONEXION" && guardados ? (
    <View testID="sin-conexion-guardados" style={{ gap: tokens.space2 }}>
      <View style={{ paddingHorizontal: tokens.space4 }}>
        <Aviso tono="advertencia" titulo={t("sesion.sinConexionTitulo")} texto={t("sesion.sinConexionAgregar")} />
      </View>
      {guardados.ejercicios.filter((e) => coincide(e.nombre, texto)).length === 0 ? (
        <Texto tamanio="sm" tono="muted" centrado style={{ padding: tokens.space4 }}>{t("sesion.sinGuardados")}</Texto>
      ) : (
        guardados.ejercicios
          .filter((e) => coincide(e.nombre, texto))
          .map((e) => (
            <FilaGuardado
              key={e.id}
              ejercicio={e}
              busqueda={texto}
              elegido={seleccion.elegidos.some((x) => x.id === e.id)}
              onPress={() => guardados.alternar(e)}
            />
          ))
      )}
    </View>
  ) : error === "SIN_CONEXION" ? (
    <EstadoCentrado icono="wifi-off" titulo={t("ejercicios.sinConexionTitulo")} texto={t("ejercicios.sinConexionTexto")} testID="sin-conexion">
      <Boton etiqueta={t("ejercicios.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
    </EstadoCentrado>
  ) : error ? (
    <EstadoCentrado icono="alert-outline" titulo={t("ejercicios.errorTitulo")} texto={t("ejercicios.errorTexto")} testID="error-biblioteca">
      <Boton etiqueta={t("ejercicios.reintentar")} variante="secundario" onPress={() => void consulta.refetch()} />
    </EstadoCentrado>
  ) : (
    <EstadoCentrado
      icono="magnify"
      titulo={buscando ? t("ejercicios.sinResultadosTitulo", { texto: texto.trim() }) : t("ejercicios.sinResultadosFiltros")}
      texto={t("ejercicios.sinResultadosTexto")}
      testID="sin-resultados"
    >
      {!soloLectura && !seleccion ? (
        <Boton
          etiqueta={buscando ? t("ejercicios.crearConNombre", { texto: texto.trim() }) : t("ejercicios.crear")}
          onPress={() => crear(buscando ? texto.trim() : undefined)}
        />
      ) : null}
    </EstadoCentrado>
  );

  const opciones =
    hoja === "equipamiento"
      ? EQUIPAMIENTOS.map((v) => ({ valor: v as string, texto: etiquetas.equipamiento[v] }))
      : MUSCULOS.map((v) => ({ valor: v as string, texto: etiquetas.musculo[v] }));

  return (
    <PantallaEjercicios testID={seleccion ? "elegir-ejercicios" : "biblioteca"}>
      {seleccion ? (
        <BarraNavegacion
          titulo={seleccion.titulo ?? t("elegirEjercicios.titulo")}
          izquierda={<BotonTexto texto={t("elegirEjercicios.cancelar")} onPress={seleccion.onCancelar} />}
        />
      ) : (
        <BarraNavegacion
          titulo={t("ejercicios.titulo")}
          respaldo="/entrenamiento"
          derecha={
            <BotonIcono icono="plus" etiqueta={t("ejercicios.crear")} acento disabled={soloLectura} onPress={() => crear()} testID="crear-ejercicio" />
          }
        />
      )}
      <View style={{ paddingHorizontal: tokens.space4, gap: tokens.space3, paddingBottom: tokens.space3 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.space2,
            minHeight: tokens.touchMin,
            paddingLeft: tokens.space3,
            borderRadius: tokens.radiusMd,
            backgroundColor: tokens.colorSurface2,
            borderWidth: 1,
            borderColor: tokens.colorBorder,
          }}
        >
          <MaterialCommunityIcons name="magnify" size={20} color={tokens.colorTextMuted} />
          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder={t("ejercicios.buscar")}
            accessibilityLabel={t("ejercicios.buscar")}
            placeholderTextColor={tokens.colorTextSubtle}
            autoCorrect={false}
            returnKeyType="search"
            testID="buscar-ejercicio"
            style={[{ flex: 1, minHeight: tokens.touchMin, color: tokens.colorText, fontSize: tamanios.textMd }, Platform.OS === "web" ? SIN_CONTORNO_WEB : null]}
          />
          {texto ? <BotonIcono icono="close-circle" etiqueta={t("ejercicios.borrarBusqueda")} onPress={() => setTexto("")} /> : null}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
          <ChipFiltro
            texto={etiquetaFiltro(t("ejercicios.filtroEquipamiento"), equipamientos.map((e) => etiquetas.equipamiento[e]))}
            activo={equipamientos.length > 0}
            onPress={() => abrirHoja("equipamiento")}
            testID="filtro-equipamiento"
          />
          <ChipFiltro
            texto={etiquetaFiltro(t("ejercicios.filtroMusculo"), musculos.map((m) => etiquetas.musculo[m]))}
            activo={musculos.length > 0}
            onPress={() => abrirHoja("musculo")}
            testID="filtro-musculo"
          />
          {conFiltros ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ejercicios.limpiar")}
              onPress={() => {
                setEquipamientos([]);
                setMusculos([]);
              }}
              style={{ minHeight: tokens.touchMin, justifyContent: "center", paddingHorizontal: tokens.space3 }}
            >
              <Texto tamanio="sm" peso="semibold" tono="acento">{t("ejercicios.limpiar")}</Texto>
            </Pressable>
          ) : null}
        </View>
      </View>
      <FlatList
        data={items}
        keyExtractor={(item) => (item.tipo === "letra" ? `letra-${item.letra}` : item.ejercicio.id)}
        renderItem={({ item }) =>
          item.tipo === "letra" ? (
            <View style={{ paddingHorizontal: tokens.space4, paddingVertical: tokens.space1, backgroundColor: tokens.colorSurface2 }}>
              <Texto tamanio="xs" peso="bold" tono="muted">{item.letra}</Texto>
            </View>
          ) : (
            <FilaEjercicio
              ejercicio={item.ejercicio}
              busqueda={texto}
              elegido={seleccion ? seleccion.elegidos.some((e) => e.id === item.ejercicio.id) : undefined}
              onPress={() => (seleccion ? seleccion.alternar(item.ejercicio) : router.push(`/ejercicios/${item.ejercicio.id}`))}
            />
          )
        }
        ListHeaderComponent={cabecera}
        ListHeaderComponentStyle={{ paddingHorizontal: tokens.space4 }}
        ListEmptyComponent={vacio}
        ListFooterComponent={
          consulta.isFetchingNextPage ? <ActivityIndicator style={{ margin: tokens.space4 }} color={tokens.brandAccentText} accessibilityLabel={t("ejercicios.cargandoMas")} /> : undefined
        }
        onEndReached={() => {
          if (consulta.hasNextPage && !consulta.isFetchingNextPage) void consulta.fetchNextPage();
        }}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: tokens.space8 }}
        testID="lista-ejercicios"
      />
      {seleccion ? (
        <View style={{ padding: tokens.space4, borderTopWidth: 1, borderTopColor: tokens.colorBorder }}>
          <Boton
            etiqueta={
              seleccion.etiquetaAgregar
                ? seleccion.etiquetaAgregar(seleccion.elegidos.length)
                : seleccion.elegidos.length
                  ? t("elegirEjercicios.agregarN", { n: seleccion.elegidos.length })
                  : t("elegirEjercicios.agregar")
            }
            grande
            disabled={seleccion.elegidos.length === 0}
            onPress={seleccion.onAgregar}
            testID="agregar-elegidos"
          />
        </View>
      ) : null}
      <Hoja
        visible={hoja !== null}
        onCerrar={() => setHoja(null)}
        titulo={hoja === "equipamiento" ? t("ejercicios.filtroEquipamiento") : t("ejercicios.filtroMusculo")}
        testID="hoja-filtro"
        pie={
          <View style={{ gap: tokens.space2 }}>
            {hoja === "musculo" ? <Texto tamanio="xs" tono="muted">{t("ejercicios.ayudaMusculo")}</Texto> : null}
            <View style={{ flexDirection: "row", gap: tokens.space2 }}>
              <View style={{ flex: 1 }}>
                <Boton etiqueta={t("ejercicios.limpiar")} variante="secundario" onPress={() => setBorrador([])} />
              </View>
              <View style={{ flex: 1 }}>
                <Boton etiqueta={borrador.length ? t("ejercicios.aplicarN", { n: borrador.length }) : t("ejercicios.aplicar")} onPress={aplicar} testID="aplicar-filtro" />
              </View>
            </View>
          </View>
        }
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
          {opciones.map((o) => (
            <ChipOpcion key={o.valor} texto={o.texto} elegido={borrador.includes(o.valor)} onPress={() => alternar(o.valor)} />
          ))}
        </View>
      </Hoja>
    </PantallaEjercicios>
  );
}
