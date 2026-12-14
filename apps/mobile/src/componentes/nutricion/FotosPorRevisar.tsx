import { etiquetas } from "@app/shared";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { EtiquetaSeccion, Tarjeta } from "@/componentes/Basicos";
import { Imagen } from "@/componentes/nutricion/EstadoFoto";
import { Texto } from "@/componentes/Texto";
import { useFotosPorRevisar, useUrlDeFoto } from "@/estado/foto-plato";
import { t } from "@/i18n/t";
import type { FotoPendiente } from "@/lib/foto-plato";
import { useApariencia } from "@/tema/apariencia";

/** Tarjeta del diario con las fotos sin confirmar de las últimas 24 horas (C-29, mockup 16). */

function Fila({ foto }: { foto: FotoPendiente }) {
  const { tokens } = useApariencia();
  const url = useUrlDeFoto(foto.ruta).data ?? null;
  const nombre = foto.momento ? etiquetas.momentoComida[foto.momento] : t("fotoPlato.boton");
  const estado = t(foto.estado === "listo" ? "fotoPlato.lista" : "fotoPlato.analizando");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${nombre}, ${estado}`}
      onPress={() => router.push({ pathname: "/nutricion/foto-resultado", params: { fotoId: foto.id } })}
      testID={`por-revisar-${foto.id}`}
      style={{ flexDirection: "row", alignItems: "center", gap: tokens.space3, minHeight: tokens.touchPrimary }}
    >
      <View style={{ width: tokens.touchMin }}>
        <Imagen uri={url} alto={tokens.touchMin} />
      </View>
      <View style={{ flex: 1 }}>
        <Texto tamanio="sm" peso="semibold">{nombre}</Texto>
        <Texto tamanio="xs" tono="muted">{estado}</Texto>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.colorTextSubtle} />
    </Pressable>
  );
}

export function FotosPorRevisar() {
  const pendientes = useFotosPorRevisar().data;
  if (!pendientes || pendientes.length === 0) return null;
  return (
    <Tarjeta testID="fotos-por-revisar">
      <EtiquetaSeccion>{t("fotoPlato.porRevisar")}</EtiquetaSeccion>
      {pendientes.map((f) => (
        <Fila key={f.id} foto={f} />
      ))}
    </Tarjeta>
  );
}
