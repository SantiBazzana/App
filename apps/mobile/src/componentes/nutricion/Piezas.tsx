import { MaterialCommunityIcons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { Platform, Pressable, ScrollView, TextInput, View, type TextStyle } from "react-native";
import { Texto } from "@/componentes/Texto";
import { useApariencia } from "@/tema/apariencia";

/** Piezas comunes de las pantallas de objetivos y metas (C-22, mockup). */

/** Con texto grande (escala ≥ 1,15) las filas y las grillas se apilan. */
export function useTextoGrande(): boolean {
  return useApariencia().escala >= 1.15;
}

/** Contenido con scroll y pie fijo con la acción principal. */
export function ConPie({ children, pie }: { children: ReactNode; pie: ReactNode }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: tokens.space4, gap: tokens.space4, paddingBottom: tokens.space8 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      <View style={{ padding: tokens.space4, borderTopWidth: 1, borderTopColor: tokens.colorBorder, backgroundColor: tokens.colorBg, gap: tokens.space3 }}>{pie}</View>
    </View>
  );
}

/** Barras de progreso del asistente (paso n de total). */
export function Pasos({ paso, total }: { paso: number; total: number }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", gap: tokens.space2 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 4, borderRadius: tokens.radiusFull, backgroundColor: i < paso ? tokens.brandAccent : tokens.colorSurface3 }} />
      ))}
    </View>
  );
}

/** Opción en tarjeta con título, detalle y radio; deshabilitada muestra un candado. */
export function OpcionTarjeta({
  titulo,
  detalle,
  elegida,
  deshabilitada = false,
  onPress,
  testID,
}: {
  titulo: string;
  detalle?: string;
  elegida: boolean;
  deshabilitada?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={detalle ? `${titulo}, ${detalle}` : titulo}
      accessibilityState={{ checked: elegida, disabled: deshabilitada }}
      disabled={deshabilitada}
      onPress={onPress}
      testID={testID}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.space3,
        minHeight: tokens.touchPrimary,
        padding: tokens.space4,
        borderRadius: tokens.radiusLg,
        borderWidth: elegida ? 2 : 1,
        borderColor: elegida ? tokens.brandAccent : tokens.colorBorder,
        backgroundColor: elegida ? tokens.brandAccentSoft : tokens.colorSurface,
        opacity: deshabilitada ? 0.6 : 1,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Texto peso="semibold">{titulo}</Texto>
        {detalle ? <Texto tamanio="sm" tono="muted">{detalle}</Texto> : null}
      </View>
      {deshabilitada ? (
        <MaterialCommunityIcons name="lock-outline" size={22} color={tokens.colorTextMuted} />
      ) : (
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: 2,
            borderColor: elegida ? tokens.brandAccent : tokens.colorBorderStrong,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {elegida ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: tokens.brandAccent }} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const SIN_CONTORNO_WEB = { outlineStyle: "none", outlineWidth: 0 } as unknown as TextStyle;

/** Fila editable de una meta: etiqueta (con punto de color y detalle) y número con unidad. */
export function FilaValor({
  etiqueta,
  detalle,
  color,
  unidad,
  valor,
  onCambio,
  error,
  testID,
}: {
  etiqueta: string;
  detalle?: string;
  color?: string;
  unidad: string;
  valor: string;
  onCambio: (v: string) => void;
  error?: string;
  testID?: string;
}) {
  const { tokens, texto } = useApariencia();
  const grande = useTextoGrande();
  return (
    <View style={{ gap: tokens.space1 }}>
      <View style={{ flexDirection: grande ? "column" : "row", alignItems: grande ? "stretch" : "center", gap: tokens.space2 }}>
        <View style={{ flex: grande ? undefined : 1, flexDirection: "row", alignItems: "center", gap: tokens.space2, flexWrap: "wrap" }}>
          {color ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} /> : null}
          <Texto tamanio="sm" peso="medium">{etiqueta}</Texto>
          {detalle ? <Texto tamanio="xs" tono="muted">{detalle}</Texto> : null}
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            width: grande ? undefined : 144,
            minHeight: tokens.touchMin,
            borderRadius: tokens.radiusMd,
            borderWidth: 1,
            borderColor: error ? tokens.colorDanger : tokens.colorBorder,
            backgroundColor: tokens.colorSurface2,
            paddingRight: tokens.space3,
          }}
        >
          <TextInput
            accessibilityLabel={etiqueta}
            testID={testID}
            value={valor}
            onChangeText={onCambio}
            keyboardType="decimal-pad"
            placeholder="—"
            placeholderTextColor={tokens.colorTextSubtle}
            style={[
              { flex: 1, minWidth: 0, minHeight: tokens.touchMin, paddingHorizontal: tokens.space3, color: tokens.colorText, fontSize: texto.textMd, textAlign: "right", fontVariant: ["tabular-nums"] },
              Platform.OS === "web" ? SIN_CONTORNO_WEB : null,
            ]}
          />
          <Texto tamanio="sm" tono="muted">{unidad}</Texto>
        </View>
      </View>
      {error ? <Texto tamanio="xs" tono="peligro" style={{ textAlign: grande ? "left" : "right" }}>{error}</Texto> : null}
    </View>
  );
}

/** Pastilla con el tipo de día. */
export function Pastilla({ texto, acento }: { texto: string; acento: boolean }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ paddingHorizontal: tokens.space2, paddingVertical: 2, borderRadius: tokens.radiusFull, backgroundColor: acento ? tokens.brandAccentSoft : tokens.colorSurface2 }}>
      <Texto tamanio="xs" peso="semibold" tono={acento ? "acento" : "muted"}>{texto}</Texto>
    </View>
  );
}

/** Enlace de texto con ícono opcional (alto táctil mínimo). */
export function Enlace({ texto, icono, onPress, testID }: { texto: string; icono?: "refresh"; onPress: () => void; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      onPress={onPress}
      testID={testID}
      style={{ flexDirection: "row", alignItems: "center", gap: tokens.space1, minHeight: tokens.touchMin, alignSelf: "flex-start" }}
    >
      {icono ? <MaterialCommunityIcons name={icono} size={16} color={tokens.brandAccentText} /> : null}
      <Texto tamanio="sm" peso="semibold" tono="acento">{texto}</Texto>
    </Pressable>
  );
}
