import { etiquetas, vistaPreviaReceta } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Aviso, EtiquetaSeccion } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios } from "@/componentes/Ejercicios";
import { EstrellaFavorito } from "@/componentes/nutricion/Favorito";
import { Valores } from "@/componentes/nutricion/Lista";
import { ConPie, Enlace } from "@/componentes/nutricion/Piezas";
import { Texto } from "@/componentes/Texto";
import { useAgregar, useBorrarItem, useDia, useEditarItem } from "@/estado/diario";
import { useReceta } from "@/estado/propios";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { formatoDecimal, paramsDelMomento, textoPorciones, textoPorcionesReceta, type ItemDiario, type Resultado } from "@/lib/diario";
import type { RecetaCompleta } from "@/lib/propios";
import { useApariencia } from "@/tema/apariencia";

/**
 * Detalle de receta (C-24, D4, mockup 11): porciones de a ½ con vista previa antes de guardar.
 * Con `itemId` edita la cantidad de un ítem de receta del diario y permite borrarlo.
 */

const PASO = 0.5;
const MAX_PORCIONES = 100;

function Detalle({ receta, item, fecha, momento }: { receta: RecetaCompleta; item: ItemDiario | null; fecha: string; momento: ItemDiario["momento"] }) {
  const { tokens } = useApariencia();
  const conectado = useHayRed();
  const nombreMomento = etiquetas.momentoComida[momento];
  const agregar = useAgregar(fecha, momento);
  const editar = useEditarItem(fecha);
  const borrar = useBorrarItem(fecha);
  const [cantidad, setCantidad] = useState(item?.cantidadPorciones ?? 1);
  const [error, setError] = useState<string | null>(null);
  const vista = vistaPreviaReceta(receta, cantidad);

  const guardar = async () => {
    setError(null);
    let r: Resultado;
    if (item) r = await editar.mutateAsync({ itemId: item.id, cambio: { cantidadPorciones: cantidad } });
    else r = await agregar.mutateAsync({ recetaId: receta.id, cantidadPorciones: cantidad });
    if (r.ok) router.dismissTo("/nutricion");
    else setError(r.mensaje);
  };
  const cambiar = (delta: number) => setCantidad((c) => Math.min(MAX_PORCIONES, Math.max(PASO, c + delta)));

  return (
    <ConPie
      pie={
        <>
          <Boton
            etiqueta={item ? t("diario.guardarCambios") : t("diario.agregarA", { momento: nombreMomento })}
            etiquetaCargando={t("diario.guardando")}
            cargando={agregar.isPending || editar.isPending}
            grande
            disabled={!conectado}
            onPress={() => void guardar()}
            testID="guardar-item"
          />
          {!conectado ? <Boton etiqueta={t("diario.reintentar")} variante="fantasma" onPress={() => void guardar()} testID="reintentar" /> : null}
          {item ? (
            <Boton
              etiqueta={t("diario.borrar")}
              variante="fantasma"
              disabled={!conectado}
              onPress={() => {
                borrar(item);
                router.dismissTo("/nutricion");
              }}
              testID="borrar-item"
            />
          ) : null}
        </>
      }
    >
      {!conectado ? <Aviso tono="advertencia" titulo={t("diario.sinConexionTitulo")} texto={t("diario.sinConexionTexto")} testID="sin-conexion" /> : null}
      {error ? <Aviso tono="error" titulo={t("diario.errorGuardarTitulo")} texto={error} testID="error-guardar" /> : null}
      <View style={{ gap: tokens.space1 }}>
        <Texto tamanio="xl" peso="bold" accessibilityRole="header">{item?.nombre ?? receta.nombre}</Texto>
        <Texto tamanio="xs" tono="subtle">
          {t("propios.tuReceta", {
            porciones: textoPorcionesReceta(receta.porciones),
            ingredientes: receta.ingredientes === 1 ? t("propios.unIngrediente") : t("propios.nIngredientes", { n: receta.ingredientes }),
          })}
        </Texto>
      </View>
      <EtiquetaSeccion>{t("propios.porciones")}</EtiquetaSeccion>
      <View style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3 }}>
        <BotonIcono icono="minus" etiqueta={t("diario.menos")} onPress={() => cambiar(-PASO)} disabled={cantidad <= PASO} testID="menos" />
        <Texto tamanio="2xl" peso="bold" centrado style={{ flex: 1 }} testID="cantidad">{textoPorciones(cantidad)}</Texto>
        <BotonIcono icono="plus" etiqueta={t("diario.mas")} onPress={() => cambiar(PASO)} disabled={cantidad >= MAX_PORCIONES} testID="mas" />
      </View>
      <Texto tamanio="sm" tono="muted" centrado testID="gramos-porcion">{t("diario.deAMedio", { gramos: formatoDecimal(vista.gramos) })}</Texto>
      <Valores {...vista} />
      <View style={{ alignSelf: "center" }}>
        <Enlace texto={t("propios.verReceta")} onPress={() => router.push({ pathname: "/nutricion/receta", params: { id: receta.id } })} testID="ver-receta" />
      </View>
    </ConPie>
  );
}

export default function DetalleReceta() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ fecha?: string; momento?: string; recetaId?: string; itemId?: string }>();
  const { fecha, momento } = paramsDelMomento(params);
  const dia = useDia(fecha);
  const item = params.itemId ? (dia.data?.find((i) => i.id === params.itemId) ?? null) : null;
  const recetaId = item ? item.recetaId : (params.recetaId ?? null);
  const receta = useReceta(recetaId);
  const cargando = (params.itemId && dia.isPending) || (recetaId !== null && receta.isPending);

  let contenido;
  if (cargando) {
    contenido = (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={tokens.brandAccent} />
      </View>
    );
  } else if (!receta.data || (params.itemId && !item)) {
    contenido = (
      <View style={{ padding: tokens.space4 }}>
        <Aviso tono="error" texto={t("propios.recetaNoDisponible")} testID="no-disponible" />
      </View>
    );
  } else {
    contenido = <Detalle receta={receta.data} item={item} fecha={fecha} momento={item?.momento ?? momento} />;
  }

  return (
    <PantallaEjercicios testID="pantalla-detalle-receta">
      <BarraNavegacion respaldo="/nutricion" derecha={<EstrellaFavorito referencia={recetaId ? { recetaId } : null} />} />
      {contenido}
    </PantallaEjercicios>
  );
}
