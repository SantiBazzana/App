import { etiquetas } from "@app/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { BarraNavegacion, BotonIcono, PantallaEjercicios, volver } from "@/componentes/Ejercicios";
import { pedirFoto, type OrigenFoto } from "@/componentes/nutricion/EntradaFoto";
import { EstadoCentrado, Imagen } from "@/componentes/nutricion/EstadoFoto";
import { Texto } from "@/componentes/Texto";
import { useContextoEjercicios } from "@/estado/ejercicios";
import { useRefrescarFotos } from "@/estado/foto-plato";
import { useHayRed } from "@/estado/red";
import { t } from "@/i18n/t";
import { paramsDelMomento } from "@/lib/diario";
import { analizarFoto, type FotoElegida } from "@/lib/foto-plato";
import { useApariencia } from "@/tema/apariencia";

/** Vista previa y envío de la foto (C-29, mockup 4, 5 y 15). Nada se sube hasta "Usar esta foto". */

type Envio = "previa" | "enviando" | "sin-conexion" | "cuota" | "error";

export default function Foto() {
  const { tokens } = useApariencia();
  const params = useLocalSearchParams<{ fecha?: string; momento?: string; origen?: string; uri?: string; ancho?: string; alto?: string }>();
  const { fecha, momento } = paramsDelMomento(params);
  const origen: OrigenFoto = params.origen === "galeria" ? "galeria" : "camara";
  const { gimnasioId } = useContextoEjercicios();
  const conectado = useHayRed();
  const refrescar = useRefrescarFotos();
  const [foto, setFoto] = useState<FotoElegida | null>(
    params.uri ? { uri: params.uri, width: Number(params.ancho) || 0, height: Number(params.alto) || 0 } : null,
  );
  const [envio, setEnvio] = useState<Envio>("previa");

  const aMano = () => router.replace({ pathname: "/nutricion/agregar", params: { fecha, momento } });
  const cerrar = () => volver("/nutricion");

  const usar = async () => {
    if (!foto || !gimnasioId) return;
    setEnvio("enviando");
    const r = await analizarFoto(gimnasioId, foto, fecha, momento);
    refrescar();
    if (r.ok) router.replace({ pathname: "/nutricion/foto-resultado", params: { fotoId: r.fotoId } });
    else setEnvio(r.codigo === "SIN_CONEXION" ? "sin-conexion" : r.codigo === "CUOTA_AGOTADA" ? "cuota" : "error");
  };

  const otra = async () => {
    const r = await pedirFoto(origen);
    if (r.permiso && r.foto) {
      setFoto(r.foto);
      setEnvio("previa");
    }
  };

  const barra = (titulo: string) => (
    <BarraNavegacion
      titulo={titulo}
      izquierda={<BotonIcono icono="close" etiqueta={t("fotoPlato.cerrar")} onPress={cerrar} testID="cerrar-foto" />}
      respaldo="/nutricion"
    />
  );

  if (envio === "enviando") {
    return (
      <PantallaEjercicios testID="pantalla-foto">
        {barra(etiquetas.momentoComida[momento])}
        <EstadoCentrado titulo={t("fotoPlato.analizandoTitulo")} texto={t("fotoPlato.analizandoTexto")} foto={foto?.uri ?? null} testID="analizando" />
      </PantallaEjercicios>
    );
  }

  if (envio === "cuota") {
    return (
      <PantallaEjercicios testID="pantalla-foto">
        {barra(etiquetas.momentoComida[momento])}
        <EstadoCentrado
          icono="clock-outline"
          titulo={t("fotoPlato.limiteTitulo")}
          texto={t("fotoPlato.errorEnvioTexto")}
          testID="foto-sin-cuota"
          pie={<Boton etiqueta={t("fotoPlato.cargarAMano")} grande onPress={aMano} testID="cargar-a-mano" />}
        />
      </PantallaEjercicios>
    );
  }

  const sinRed = !conectado || envio === "sin-conexion";

  return (
    <PantallaEjercicios testID="pantalla-foto">
      {barra(t("fotoPlato.tuFoto"))}
      <View style={{ flex: 1, padding: tokens.space4, gap: tokens.space3 }}>
        {sinRed ? (
          <Aviso tono="advertencia" titulo={t("fotoPlato.sinConexionTitulo")} texto={t("fotoPlato.sinConexionTexto")} testID="sin-conexion" />
        ) : null}
        {envio === "error" ? (
          <Aviso tono="error" titulo={t("fotoPlato.errorEnvioTitulo")} texto={t("fotoPlato.errorEnvioTexto")} testID="error-envio" />
        ) : null}
        <View style={{ flex: 1 }}>
          <Imagen uri={foto?.uri ?? null} alto={360} />
        </View>
        <Texto tamanio="sm" tono="muted" centrado>{t("fotoPlato.consejo")}</Texto>
      </View>
      <View style={{ padding: tokens.space4, gap: tokens.space3 }}>
        <Boton etiqueta={t("fotoPlato.usar")} grande disabled={!conectado || !foto} onPress={() => void usar()} testID="usar-foto" />
        {sinRed || envio === "error" ? (
          <Boton etiqueta={t("fotoPlato.cargarAMano")} variante="fantasma" onPress={aMano} testID="cargar-a-mano" />
        ) : (
          <Boton etiqueta={t("fotoPlato.otra")} variante="secundario" onPress={() => void otra()} testID="sacar-otra" />
        )}
      </View>
    </PantallaEjercicios>
  );
}
