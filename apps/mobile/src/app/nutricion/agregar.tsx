import { MaterialCommunityIcons } from "@expo/vector-icons";
import { etiquetas, vistaPreviaItem } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, TextInput, View, type TextStyle } from "react-native";
import { Aviso, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useAgregar, useBusqueda, useRecientes } from "@/estado/diario";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal, paramsDelMomento, TEXTO_MINIMO, textoPorciones, type AlimentoEncontrado, type AlimentoReciente } from "@/lib/diario";
import { useApariencia } from "@/tema/apariencia";

/** Agregar a un momento (C-23, D5, mockup 5 y 6): buscador con recientes y carga rápida. */

const SIN_CONTORNO_WEB = { outlineStyle: "none", outlineWidth: 0 } as unknown as TextStyle;

/** Porción más común del alimento para la fila: la primera, o 100 g si no tiene. */
function resumenAlimento(a: AlimentoEncontrado): string {
  const p = a.porciones[0];
  const cantidad = p
    ? { porcionGramos: p.gramos, cantidad: 1 }
    : { gramos: 100 };
  const v = vistaPreviaItem(a, cantidad);
  const texto = p ? `1 ${p.nombre} · ${formatoDecimal(p.gramos)} g` : "100 g";
  return t("diario.resumenFila", { cantidad: texto, kcal: formatoKcal(v.kcal) });
}

function resumenReciente(r: AlimentoReciente): string {
  const v = vistaPreviaItem(r, { gramos: r.gramos });
  const texto =
    r.porcionNombre !== null && r.cantidadPorciones !== null
      ? `${textoPorciones(r.cantidadPorciones)} ${r.porcionNombre} · ${formatoDecimal(r.gramos)} g`
      : `${formatoDecimal(r.gramos)} g`;
  return t("diario.resumenFila", { cantidad: texto, kcal: formatoKcal(v.kcal) });
}

function Fila({ titulo, detalle, onPress, derecha, primera, testID }: { titulo: string; detalle: string; onPress: () => void; derecha: React.ReactNode; primera: boolean; testID: string }) {
  const { tokens } = useApariencia();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary,
        paddingHorizontal: tokens.space4,
        borderTopWidth: primera ? 0 : 1,
        borderTopColor: tokens.colorBorder,
      }}
    >
      <Pressable accessibilityRole="button" accessibilityLabel={`${titulo}, ${detalle}`} onPress={onPress} testID={testID} style={{ flex: 1, minWidth: 0, paddingVertical: tokens.space2 }}>
        <Texto tamanio="sm" peso="semibold" numberOfLines={2}>{titulo}</Texto>
        <Texto tamanio="xs" tono="muted">{detalle}</Texto>
      </Pressable>
      {derecha}
    </View>
  );
}

function Lista({ children }: { children: React.ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ backgroundColor: tokens.colorSurface, borderWidth: 1, borderColor: tokens.colorBorder, borderRadius: tokens.radiusLg, overflow: "hidden" }}>
      {children}
    </View>
  );
}

export default function Agregar() {
  const { tokens, texto: escala } = useApariencia();
  const { fecha, momento } = paramsDelMomento(useLocalSearchParams<{ fecha?: string; momento?: string }>());
  const nombreMomento = etiquetas.momentoComida[momento];
  const conectado = useHayRed();
  const [texto, setTexto] = useState("");
  const [foco, setFoco] = useState(true);
  const busqueda = useBusqueda(texto);
  const recientes = useRecientes();
  const agregar = useAgregar(fecha, momento);
  const [error, setError] = useState<string | null>(null);

  const abrirDetalle = (alimentoId: string) =>
    router.push({ pathname: "/nutricion/alimento", params: { fecha, momento, alimentoId } });

  const agregarReciente = async (r: AlimentoReciente) => {
    setError(null);
    const item =
      r.porcionId !== null && r.cantidadPorciones !== null
        ? { alimentoId: r.alimentoId, porcionId: r.porcionId, cantidadPorciones: r.cantidadPorciones }
        : { alimentoId: r.alimentoId, gramos: r.gramos };
    const res = await agregar.mutateAsync(item);
    if (res.ok) volver("/nutricion");
    else setError(res.mensaje);
  };

  const mostrandoResultados = texto.trim().length >= TEXTO_MINIMO;

  return (
    <PantallaEjercicios testID="pantalla-agregar">
      <BarraNavegacion
        titulo={t("diario.agregarA", { momento: nombreMomento })}
        izquierda={<BotonIcono icono="close" etiqueta={t("diario.cerrar")} onPress={() => volver("/nutricion")} />}
        respaldo="/nutricion"
      />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space8 }} keyboardShouldPersistTaps="handled">
        {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} testID="sin-conexion" /> : null}
        {error ? <Aviso tono="error" titulo={t("diario.errorGuardarTitulo")} texto={error} testID="error-agregar" /> : null}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: tokens.space2,
            minHeight: tokens.touchPrimary,
            paddingHorizontal: tokens.space4,
            borderRadius: tokens.radiusMd,
            borderWidth: foco ? 2 : 1,
            borderColor: foco ? tokens.brandAccent : tokens.colorBorder,
            backgroundColor: tokens.colorSurface,
          }}
        >
          <MaterialCommunityIcons name="magnify" size={20} color={tokens.colorTextMuted} />
          <TextInput
            accessibilityLabel={t("diario.buscarPlaceholder")}
            testID="buscar-alimento"
            autoFocus
            value={texto}
            onChangeText={setTexto}
            onFocus={() => setFoco(true)}
            onBlur={() => setFoco(false)}
            placeholder={t("diario.buscarPlaceholder")}
            placeholderTextColor={tokens.colorTextSubtle}
            returnKeyType="search"
            autoCorrect={false}
            maxLength={60}
            style={[{ flex: 1, minHeight: tokens.touchPrimary, color: tokens.colorText, fontSize: escala.textMd }, Platform.OS === "web" ? SIN_CONTORNO_WEB : null]}
          />
          {texto ? <BotonIcono icono="close-circle" etiqueta={t("diario.limpiarBusqueda")} onPress={() => setTexto("")} /> : null}
        </View>

        {mostrandoResultados ? (
          busqueda.isPending || busqueda.pedido !== texto.trim() ? (
            <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("diario.buscando")} />
          ) : busqueda.error ? (
            <Aviso tono="error" texto={t("diario.errorBusqueda")} />
          ) : (
            <>
              {busqueda.data && busqueda.data.length > 0 ? (
                <Lista>
                  {busqueda.data.map((a, i) => (
                    <Fila
                      key={a.id}
                      primera={i === 0}
                      titulo={a.marca ? `${a.nombre} · ${a.marca}` : a.nombre}
                      detalle={resumenAlimento(a)}
                      onPress={() => abrirDetalle(a.id)}
                      testID={`resultado-${a.id}`}
                      derecha={<MaterialCommunityIcons name="chevron-right" size={20} color={tokens.colorTextSubtle} />}
                    />
                  ))}
                </Lista>
              ) : (
                <Texto tono="muted" centrado testID="sin-resultados">{t("diario.sinResultados", { texto: texto.trim() })}</Texto>
              )}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", flexWrap: "wrap", gap: tokens.space1 }}>
                <Texto tamanio="sm" tono="muted">{t("diario.noEsta")}</Texto>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: "/nutricion/carga-rapida", params: { fecha, momento, nombre: texto.trim() } })}
                  style={{ minHeight: tokens.touchMin, justifyContent: "center" }}
                >
                  <Texto tamanio="sm" peso="semibold" tono="acento">{t("diario.noEstaEnlace")}</Texto>
                </Pressable>
              </View>
            </>
          )
        ) : (
          <>
            <Boton
              etiqueta={t("diario.cargaRapidaBoton")}
              variante="secundario"
              onPress={() => router.push({ pathname: "/nutricion/carga-rapida", params: { fecha, momento } })}
              testID="carga-rapida"
            />
            <EtiquetaSeccion>{t("diario.recientes")}</EtiquetaSeccion>
            {recientes.isPending ? (
              <ActivityIndicator color={tokens.brandAccent} />
            ) : recientes.data && recientes.data.length > 0 ? (
              <View testID="recientes">
                <Lista>
                  {recientes.data.map((r, i) => (
                    <Fila
                      key={r.alimentoId}
                      primera={i === 0}
                      titulo={r.nombre}
                      detalle={resumenReciente(r)}
                      onPress={() => abrirDetalle(r.alimentoId)}
                      testID={`reciente-${r.alimentoId}`}
                      derecha={
                        <BotonIcono
                          icono="plus"
                          acento
                          etiqueta={t("diario.agregarReciente", { nombre: r.nombre })}
                          disabled={!conectado || agregar.isPending}
                          onPress={() => void agregarReciente(r)}
                          testID={`agregar-reciente-${r.alimentoId}`}
                        />
                      }
                    />
                  ))}
                </Lista>
              </View>
            ) : (
              <Texto tamanio="sm" tono="muted">{t("diario.sinRecientes")}</Texto>
            )}
          </>
        )}
      </ScrollView>
    </PantallaEjercicios>
  );
}
