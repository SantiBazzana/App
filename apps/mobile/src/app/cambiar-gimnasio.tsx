import { etiquetas } from "@app/shared";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { Aviso } from "@/componentes/Basicos";
import { Texto } from "@/componentes/Texto";
import { useCadenaActiva } from "@/estado/cadena-activa";
import { t } from "@/i18n/t";
import { resolverApariencia, useApariencia } from "@/tema/apariencia";

/** Hoja "Cambiar de gimnasio" (spec cadena-activa). Cada opción muestra el color de su cadena. */
export default function CambiarGimnasio() {
  const { tokens, tema, escala } = useApariencia();
  const { cadenas, activa, elegir } = useCadenaActiva();

  return (
    <View style={{ flex: 1, backgroundColor: tokens.colorSurface, padding: tokens.space4, gap: tokens.space3 }}>
      <Texto tamanio="lg" peso="bold">{t("cambiarGimnasio.titulo")}</Texto>
      {cadenas.map((c) => {
        const seleccionada = c.id === activa?.id;
        const color = resolverApariencia({ tema, escala, colorAcento: c.colorAcento }).tokens.brandAccent;
        return (
          <Pressable
            key={c.id}
            accessibilityRole="radio"
            accessibilityLabel={c.nombre}
            accessibilityState={{ selected: seleccionada }}
            onPress={async () => {
              await elegir(c.id);
              router.back();
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: tokens.space3,
              minHeight: tokens.touchPrimary,
              paddingHorizontal: tokens.space3,
              borderRadius: tokens.radiusMd,
              borderWidth: 1,
              borderColor: seleccionada ? tokens.brandAccent : tokens.colorBorder,
              backgroundColor: seleccionada ? tokens.brandAccentSoft : tokens.colorSurface2,
            }}
          >
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color }} />
            <View style={{ flex: 1 }}>
              <Texto>{c.nombre}</Texto>
              <Texto tamanio="xs" tono="muted">
                {t("cambiarGimnasio.sedesDe", {
                  rol: c.roles.map((r) => etiquetas.rol[r]).join(", "),
                  sedes: c.sedes.map((s) => s.nombre).join(", ") || "—",
                })}
              </Texto>
            </View>
            {seleccionada ? <Texto tono="acento" peso="bold">✓</Texto> : null}
          </Pressable>
        );
      })}
      <Aviso texto={t("cambiarGimnasio.aviso")} />
    </View>
  );
}
