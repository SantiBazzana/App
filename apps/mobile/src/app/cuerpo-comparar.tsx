import { fechasComparables, mostrarPeso, parParaComparar, POSES_FOTO, type PoseFoto } from "@app/shared";
import { useState } from "react";
import { Image, ScrollView, View } from "react-native";
import { Aviso, EstadoVacio } from "@/componentes/Basicos";
import { ChipOpcion, BarraNavegacion, PantallaEjercicios } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { useCuerpo, useUrlsDeFotosProgreso } from "@/estado/cuerpo";
import { usePreferencias } from "@/estado/preferencias";
import { t } from "@/i18n/t";
import { fechaDeCuerpo } from "@/lib/cuerpo";
import { useApariencia } from "@/tema/apariencia";

/** Comparar (C-34, mockups C): dos fechas lado a lado con la misma pose y el peso de cada día. */
export default function CompararFotos() {
  const { tokens } = useApariencia();
  const { preferencias } = usePreferencias();
  const cuerpo = useCuerpo(true);
  const fotos = cuerpo.data?.fotos ?? [];
  const fechas = fechasComparables(fotos);
  const [antesElegida, setAntes] = useState<string | null>(null);
  const [despuesElegida, setDespues] = useState<string | null>(null);
  const [pose, setPose] = useState<PoseFoto>("frente");
  const urls = useUrlsDeFotosProgreso(fotos.map((f) => f.storage_path));

  // Por defecto: la más vieja contra la más nueva.
  const antes = antesElegida ?? fechas[fechas.length - 1] ?? null;
  const despues = despuesElegida ?? fechas[0] ?? null;
  const par = antes && despues ? parParaComparar(fotos, antes, despues, pose) : null;
  const decimal = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
  const pesoDe = (fecha: string) => {
    const kg = cuerpo.data?.mediciones.find((m) => m.fecha === fecha)?.peso_kg;
    return kg === null || kg === undefined ? null : `${decimal.format(mostrarPeso(kg, preferencias.unidadPeso))} ${t(`cuerpo.unidades.${preferencias.unidadPeso}`)}`;
  };

  const lado = (titulo: string, fecha: string | null, foto: { storage_path: string } | undefined) => (
    <View style={{ flex: 1, gap: tokens.space1 }}>
      <Texto tamanio="sm" peso="semibold">{titulo}</Texto>
      <View style={{ aspectRatio: 3 / 4, borderRadius: tokens.radiusMd, overflow: "hidden", backgroundColor: tokens.colorSurface2 }}>
        {foto && urls.data?.[foto.storage_path] ? <Image source={{ uri: urls.data[foto.storage_path]! }} style={{ width: "100%", height: "100%" }} resizeMode="cover" /> : null}
      </View>
      {fecha ? <Texto tamanio="xs" tono="muted">{fechaDeCuerpo(fecha)}</Texto> : null}
      {fecha && pesoDe(fecha) ? <Texto tamanio="xs" tono="muted">{t("cuerpo.compararPesoDelDia", { peso: pesoDe(fecha)! })}</Texto> : null}
    </View>
  );

  return (
    <PantallaEjercicios testID="pantalla-comparar">
      <BarraNavegacion titulo={t("cuerpo.compararTitulo")} respaldo="/cuerpo" />
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4 }}>
        {fechas.length < 2 ? (
          <EstadoVacio icono={null} titulo={t("cuerpo.compararTitulo")} texto={t("cuerpo.compararNecesitaDos")} />
        ) : (
          <>
            <View style={{ gap: tokens.space2 }}>
              <Texto tamanio="sm" peso="semibold" tono="muted">{t("cuerpo.compararAntes")}</Texto>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
                {fechas.map((f) => <ChipOpcion key={f} texto={fechaDeCuerpo(f)} elegido={f === antes} onPress={() => setAntes(f)} />)}
              </View>
              <Texto tamanio="sm" peso="semibold" tono="muted">{t("cuerpo.compararDespues")}</Texto>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.space2 }}>
                {fechas.map((f) => <ChipOpcion key={f} texto={fechaDeCuerpo(f)} elegido={f === despues} onPress={() => setDespues(f)} />)}
              </View>
              <Texto tamanio="sm" peso="semibold" tono="muted">{t("cuerpo.pose")}</Texto>
              <View style={{ flexDirection: "row", gap: tokens.space2 }}>
                {POSES_FOTO.map((p) => <ChipOpcion key={p} texto={t(`cuerpo.poses.${p}`)} elegido={p === pose} onPress={() => setPose(p)} />)}
              </View>
            </View>
            {par ? (
              <>
                {par.pose === null ? <Aviso texto={t("cuerpo.compararPoseDistinta")} testID="aviso-pose-distinta" /> : null}
                <View style={{ flexDirection: "row", gap: tokens.space3 }} testID="par-comparar">
                  {lado(t("cuerpo.compararAntes"), antes, par.antes)}
                  {lado(t("cuerpo.compararDespues"), despues, par.despues)}
                </View>
              </>
            ) : (
              <Aviso tono="advertencia" texto={t("cuerpo.compararSinPar")} />
            )}
          </>
        )}
      </ScrollView>
    </PantallaEjercicios>
  );
}
