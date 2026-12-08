import { etiquetas, vistaPreviaItem } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { Aviso, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { Buscador, FilaLista as Fila, Lista } from "@/componentes/nutricion/Lista";
import { useTextoGrande } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAgregar, useBusqueda, useRecientes } from "@/estado/diario";
import { useBusquedaRecetas } from "@/estado/propios";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, formatoKcal, paramsDelMomento, TEXTO_MINIMO, textoPorcionNombrada, type AlimentoEncontrado, type AlimentoReciente } from "@/lib/diario";
import { useApariencia } from "@/tema/apariencia";

/**
 * Agregar a un momento (C-23, D5, mockup 5 y 6): buscador con recientes y carga rápida.
 * C-24 (D4, mockup 9 y 10): primero las recetas propias que coinciden, y crear alimento o receta.
 */

/** Porción más común del alimento para la fila: la primera, o 100 g si no tiene. */
function resumenAlimento(a: AlimentoEncontrado): string {
  const p = a.porciones[0];
  const cantidad = p
    ? { porcionGramos: p.gramos, cantidad: 1 }
    : { gramos: 100 };
  const v = vistaPreviaItem(a, cantidad);
  const texto = p ? textoPorcionNombrada(1, p.nombre, p.gramos) : "100 g";
  return t("diario.resumenFila", { cantidad: texto, kcal: formatoKcal(v.kcal) });
}

function resumenReciente(r: AlimentoReciente): string {
  const v = vistaPreviaItem(r, { gramos: r.gramos });
  const texto =
    r.porcionNombre !== null && r.cantidadPorciones !== null
      ? textoPorcionNombrada(r.cantidadPorciones, r.porcionNombre, r.gramos)
      : `${formatoDecimal(r.gramos)} g`;
  return t("diario.resumenFila", { cantidad: texto, kcal: formatoKcal(v.kcal) });
}

export default function Agregar() {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  const { fecha, momento } = paramsDelMomento(useLocalSearchParams<{ fecha?: string; momento?: string }>());
  const nombreMomento = etiquetas.momentoComida[momento];
  const conectado = useHayRed();
  const [texto, setTexto] = useState("");
  const busqueda = useBusqueda(texto);
  const recetas = useBusquedaRecetas(busqueda.pedido, busqueda.activa);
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
        <Buscador valor={texto} onCambio={setTexto} placeholder={t("diario.buscarPlaceholder")} etiquetaLimpiar={t("diario.limpiarBusqueda")} testID="buscar-alimento" />

        {mostrandoResultados ? (
          busqueda.isPending || recetas.isPending || busqueda.pedido !== texto.trim() ? (
            <ActivityIndicator color={tokens.brandAccent} accessibilityLabel={t("diario.buscando")} />
          ) : busqueda.error ? (
            <Aviso tono="error" texto={t("diario.errorBusqueda")} />
          ) : (
            <>
              {recetas.data && recetas.data.length > 0 ? (
                <>
                  <EtiquetaSeccion>{t("propios.tusRecetas")}</EtiquetaSeccion>
                  <Lista testID="resultados-recetas">
                    {recetas.data.map((r, i) => (
                      <Fila
                        key={r.id}
                        primera={i === 0}
                        titulo={r.nombre}
                        etiqueta={t("propios.etiquetaReceta")}
                        detalle={t("propios.recetaResultado", { gramos: formatoDecimal(r.gramosPorcion), kcal: formatoKcal(r.kcal) })}
                        onPress={() => router.push({ pathname: "/nutricion/detalle-receta", params: { fecha, momento, recetaId: r.id } })}
                        testID={`resultado-receta-${r.id}`}
                      />
                    ))}
                  </Lista>
                  {busqueda.data && busqueda.data.length > 0 ? <EtiquetaSeccion>{t("propios.alimentos")}</EtiquetaSeccion> : null}
                </>
              ) : null}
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
                    />
                  ))}
                </Lista>
              ) : recetas.data && recetas.data.length > 0 ? null : (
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
            <View style={{ flexDirection: grande ? "column" : "row", gap: tokens.space2 }}>
              <View style={{ flex: grande ? undefined : 1 }}>
                <Boton
                  etiqueta={t("propios.crearAlimento")}
                  variante="secundario"
                  onPress={() => router.push({ pathname: "/nutricion/alimento-propio", params: { fecha, momento, desde: "agregar" } })}
                  testID="crear-alimento"
                />
              </View>
              <View style={{ flex: grande ? undefined : 1 }}>
                <Boton
                  etiqueta={t("propios.crearReceta")}
                  variante="secundario"
                  onPress={() => router.push({ pathname: "/nutricion/receta", params: { fecha, momento, desde: "agregar" } })}
                  testID="crear-receta"
                />
              </View>
            </View>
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
