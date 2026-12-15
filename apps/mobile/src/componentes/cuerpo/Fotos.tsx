import { agruparFotosPorFecha, MAX_FOTOS_POR_FECHA, POSES_FOTO, type FotoProgreso, type PoseFoto } from "@app/shared";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Linking, Pressable, View } from "react-native";
import { Aviso, EstadoVacio } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { ChipOpcion, Dialogo, Hoja } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useUrlsDeFotosProgreso } from "@/estado/cuerpo";
import { t } from "@/i18n/t";
import { borrarFoto, fechaDeCuerpo, subirFoto, type FotoElegida } from "@/lib/cuerpo";
import { useApariencia } from "@/tema/apariencia";

/** Cuerpo › Fotos (C-34, mockups C): agregar con pose, grilla por fecha, borrar y comparar. Solo mayores de 18. */

type Origen = "camara" | "galeria";

async function pedirFoto(origen: Origen): Promise<{ permiso: false } | { permiso: true; foto: FotoElegida | null }> {
  const permiso = origen === "camara" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permiso.granted) return { permiso: false };
  // La reducción y la limpieza de EXIF las hace lib/cuerpo antes de subir.
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
  const r = origen === "camara" ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
  const asset = r.canceled ? null : r.assets[0];
  return { permiso: true, foto: asset ? { uri: asset.uri, width: asset.width, height: asset.height } : null };
}

export function Fotos({
  gimnasioId,
  fotos,
  hoy,
  esMayor,
  sinFecha,
  onCambio,
}: {
  gimnasioId: string;
  fotos: readonly FotoProgreso[];
  hoy: string;
  esMayor: boolean;
  sinFecha: boolean;
  onCambio: () => void;
}) {
  const { tokens } = useApariencia();
  const grupos = agruparFotosPorFecha(fotos);
  const urls = useUrlsDeFotosProgreso(fotos.map((f) => f.storage_path));
  const [agregando, setAgregando] = useState(false);
  const [pose, setPose] = useState<PoseFoto | null>(null);
  const [sinPermiso, setSinPermiso] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [aBorrar, setABorrar] = useState<FotoProgreso | null>(null);
  const [borrando, setBorrando] = useState(false);

  if (!esMayor) {
    return <Aviso tono="advertencia" texto={t(sinFecha ? "cuerpo.necesitaFecha" : "cuerpo.soloMayoresFotos")} testID="aviso-fotos-mayores" />;
  }

  const elegir = async (origen: Origen) => {
    setError(null);
    setSinPermiso(false);
    const pedida = await pedirFoto(origen);
    if (!pedida.permiso) return setSinPermiso(true);
    if (!pedida.foto) return;
    setSubiendo(true);
    const r = await subirFoto(gimnasioId, pedida.foto, hoy, pose);
    setSubiendo(false);
    if (!r.ok) return setError(r.mensaje);
    setAgregando(false);
    setPose(null);
    onCambio();
  };

  const borrar = async () => {
    if (!aBorrar) return;
    setBorrando(true);
    const r = await borrarFoto(aBorrar.id, aBorrar.storage_path);
    setBorrando(false);
    setABorrar(null);
    if (!r.ok) return setError(r.mensaje);
    onCambio();
  };

  const deHoy = fotos.filter((f) => f.fecha === hoy).length;

  return (
    <View style={{ gap: tokens.space4 }}>
      {error ? <Aviso tono="error" texto={error} testID="error-fotos" /> : null}
      <Boton etiqueta={t("cuerpo.agregarFoto")} grande disabled={deHoy >= MAX_FOTOS_POR_FECHA} onPress={() => setAgregando(true)} testID="agregar-foto" />
      {deHoy >= MAX_FOTOS_POR_FECHA ? <Texto tamanio="sm" tono="muted">{t("erroresCuerpo.DEMASIADAS_FOTOS_FECHA")}</Texto> : null}
      {grupos.length >= 2 ? <Boton etiqueta={t("cuerpo.comparar")} variante="secundario" onPress={() => router.push("/cuerpo-comparar")} testID="ir-comparar" /> : null}

      {grupos.length === 0 ? (
        <EstadoVacio icono={null} titulo={t("cuerpo.sinFotosTitulo")} texto={t("cuerpo.sinFotosTexto")} />
      ) : (
        grupos.map((g) => (
          <View key={g.fecha} style={{ gap: tokens.space2 }} testID={`fotos-${g.fecha}`}>
            <Texto peso="bold" accessibilityRole="header">{fechaDeCuerpo(g.fecha)}</Texto>
            <View style={{ flexDirection: "row", gap: tokens.space2 }}>
              {g.fotos.map((f) => (
                <Pressable
                  key={f.id}
                  accessibilityRole="button"
                  accessibilityLabel={t("cuerpo.fotoDe", { fecha: fechaDeCuerpo(f.fecha), pose: t(`cuerpo.poses.${f.pose ?? "sinPose"}`) })}
                  onPress={() => setABorrar(f)}
                  style={{ flex: 1, aspectRatio: 3 / 4, borderRadius: tokens.radiusMd, overflow: "hidden", backgroundColor: tokens.colorSurface2 }}
                  testID={`foto-${f.id}`}
                >
                  {urls.data?.[f.storage_path] ? <Image source={{ uri: urls.data[f.storage_path] }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : null}
                  <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: tokens.space1, backgroundColor: tokens.colorOverlay }}>
                    <Texto tamanio="xs" tono="sobreAcento">{t(`cuerpo.poses.${f.pose ?? "sinPose"}`)}</Texto>
                  </View>
                </Pressable>
              ))}
              {Array.from({ length: MAX_FOTOS_POR_FECHA - g.fotos.length }).map((_, i) => (
                <View key={`v${i}`} style={{ flex: 1 }} />
              ))}
            </View>
          </View>
        ))
      )}

      <Hoja visible={agregando} onCerrar={() => (subiendo ? undefined : setAgregando(false))} titulo={t("cuerpo.agregarFoto")} testID="hoja-foto">
        {sinPermiso ? (
          <View style={{ gap: tokens.space2 }}>
            <Aviso tono="advertencia" texto={t("cuerpo.sinPermiso")} testID="aviso-sin-permiso" />
            <Boton etiqueta={t("cuerpo.abrirAjustes")} variante="secundario" onPress={() => void Linking.openSettings()} />
          </View>
        ) : null}
        {error ? <Aviso tono="error" texto={error} /> : null}
        <Texto tamanio="sm" peso="semibold" tono="muted">{t("cuerpo.pose")}</Texto>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
          {POSES_FOTO.map((p) => (
            <ChipOpcion key={p} texto={t(`cuerpo.poses.${p}`)} elegido={pose === p} onPress={() => setPose((a) => (a === p ? null : p))} />
          ))}
        </View>
        <Boton etiqueta={t("cuerpo.sacarFoto")} cargando={subiendo} etiquetaCargando={t("cuerpo.subiendo")} onPress={() => void elegir("camara")} testID="foto-camara" />
        <Boton etiqueta={t("cuerpo.elegirGaleria")} variante="secundario" disabled={subiendo} onPress={() => void elegir("galeria")} testID="foto-galeria" />
      </Hoja>

      <Dialogo
        visible={!!aBorrar}
        titulo={t("cuerpo.borrarFotoTitulo")}
        texto={t("cuerpo.borrarFotoTexto")}
        confirmar={t("cuerpo.borrarFoto")}
        cargando={borrando}
        onConfirmar={() => void borrar()}
        onCancelar={() => setABorrar(null)}
      />
    </View>
  );
}
