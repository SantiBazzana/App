import { router } from "expo-router";
import { View } from "react-native";
import { Tarjeta } from "@/componentes/Basicos";
import { Boton } from "@/componentes/Boton";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import type { MetaDeLaApp } from "@/lib/metas";
import { useApariencia } from "@/tema/apariencia";
import { Pastilla, useTextoGrande } from "./Piezas";

const miles = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });

function Macro({ etiqueta, gramos, color }: { etiqueta: string; gramos: number; color: string }) {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  return (
    <View
      accessible
      accessibilityLabel={`${etiqueta}: ${miles.format(gramos)} g`}
      style={{ flex: grande ? undefined : 1, minWidth: 0, gap: tokens.space1, padding: tokens.space3, borderRadius: tokens.radiusMd, backgroundColor: tokens.colorSurface2 }}
    >
      <Texto tamanio="xs" tono="muted" numberOfLines={grande ? undefined : 1}>{etiqueta}</Texto>
      <Texto tamanio="lg" peso="bold">
        {miles.format(gramos)}
        <Texto tamanio="sm" tono="muted"> g</Texto>
      </Texto>
      <View style={{ height: 4, borderRadius: tokens.radiusFull, backgroundColor: color }} />
    </View>
  );
}

/** "Tus metas de hoy" (C-22, D7): la meta del día y, con el par, si es de entreno o de descanso. */
export function MetasDeHoy({ meta, configuracion, huboEntreno }: { meta: MetaDeLaApp; configuracion: readonly MetaDeLaApp[]; huboEntreno: boolean }) {
  const { tokens } = useApariencia();
  const grande = useTextoGrande();
  const par = meta.tipoDia !== "todos";
  const descanso = configuracion.find((m) => m.tipoDia === "descanso");
  return (
    <View style={{ gap: tokens.space3 }}>
      <Tarjeta testID="metas-de-hoy">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2, flexWrap: "wrap" }}>
          <Texto peso="bold" accessibilityRole="header">{t("nutricion.metasDeHoy")}</Texto>
          {par ? <Pastilla texto={huboEntreno ? t("nutricion.diaEntreno") : t("nutricion.diaDescanso")} acento={huboEntreno} /> : null}
        </View>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: tokens.space2 }}>
          <Texto tamanio="display" peso="bold" testID="kcal-de-hoy">{miles.format(meta.kcal)}</Texto>
          <Texto tono="muted">{t("nutricion.kcal")}</Texto>
        </View>
        <View style={{ flexDirection: grande ? "column" : "row", gap: tokens.space2 }}>
          <Macro etiqueta={t("metas.proteinas")} gramos={meta.proteinasG} color={tokens.macroProtein} />
          <Macro etiqueta={t("metas.carbohidratos")} gramos={meta.carbohidratosG} color={tokens.macroCarbs} />
          <Macro etiqueta={t("metas.grasas")} gramos={meta.grasasG} color={tokens.macroFat} />
        </View>
        {meta.aguaMl !== null ? <Texto tamanio="sm" tono="muted">{t("nutricion.agua", { ml: miles.format(meta.aguaMl) })}</Texto> : null}
        <Boton etiqueta={t("nutricion.editarMetas")} variante="secundario" onPress={() => router.push("/nutricion/metas")} testID="editar-metas" />
      </Tarjeta>
      {par ? (
        <Texto tamanio="sm" tono="muted">
          {huboEntreno
            ? t("nutricion.explicacionEntreno", { kcal: miles.format(descanso?.kcal ?? meta.kcal) })
            : t("nutricion.explicacionDescanso")}
        </Texto>
      ) : null}
    </View>
  );
}
