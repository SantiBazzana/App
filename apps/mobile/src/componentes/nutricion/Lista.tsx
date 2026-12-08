import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import { Platform, Pressable, TextInput, View, type TextStyle } from "react-native";
import { Boton } from "@/componentes/Boton";
import { BotonIcono } from "@/componentes/Ejercicios";
import { Texto } from "@/componentes/Texto";
import { t } from "@/i18n/t";
import { formatoDecimal } from "@/lib/diario";
import { useApariencia } from "@/tema/apariencia";

/** Listas de alimentos y recetas (C-23 Agregar, C-24 Mis alimentos y recetas). */

export function Lista({ children, testID }: { children: ReactNode; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <View testID={testID} style={{ backgroundColor: tokens.colorSurface, borderWidth: 1, borderColor: tokens.colorBorder, borderRadius: tokens.radiusLg, overflow: "hidden" }}>
      {children}
    </View>
  );
}

/** Fila tocable con título, detalle y un elemento a la derecha (chevron o botón). */
export function FilaLista({
  titulo,
  detalle,
  onPress,
  derecha,
  primera,
  testID,
  etiqueta,
}: {
  titulo: string;
  detalle: string;
  onPress: () => void;
  derecha?: ReactNode;
  primera: boolean;
  testID: string;
  /** Marca antes del detalle (por ejemplo, "Receta"). */
  etiqueta?: string;
}) {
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
      <Pressable accessibilityRole="button" accessibilityLabel={`${titulo}, ${etiqueta ? `${etiqueta}, ` : ""}${detalle}`} onPress={onPress} testID={testID} style={{ flex: 1, minWidth: 0, paddingVertical: tokens.space2 }}>
        <Texto tamanio="sm" peso="semibold" numberOfLines={2}>{titulo}</Texto>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: tokens.space1 }}>
          {etiqueta ? (
            <View style={{ paddingHorizontal: tokens.space2, borderRadius: tokens.radiusFull, backgroundColor: tokens.brandAccentSoft }}>
              <Texto tamanio="xs" peso="bold" tono="acento">{etiqueta}</Texto>
            </View>
          ) : null}
          <Texto tamanio="xs" tono="muted">{detalle}</Texto>
        </View>
      </Pressable>
      {derecha === undefined ? <MaterialCommunityIcons name="chevron-right" size={20} color={tokens.colorTextSubtle} /> : derecha}
    </View>
  );
}

/** Encabezado de sección con una acción a la derecha (mockup C-24, 2). */
export function EncabezadoSeccion({ titulo, accion, onAccion, testID }: { titulo: string; accion?: string; onAccion?: () => void; testID?: string }) {
  const { tokens } = useApariencia();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: tokens.space2 }}>
      <Texto tamanio="xs" peso="semibold" tono="subtle" mayusculas accessibilityRole="header">{titulo}</Texto>
      {accion && onAccion ? (
        <Pressable accessibilityRole="button" accessibilityLabel={accion} onPress={onAccion} testID={testID} style={{ flexDirection: "row", alignItems: "center", gap: 2, minHeight: tokens.touchMin }}>
          <MaterialCommunityIcons name="plus" size={16} color={tokens.brandAccentText} />
          <Texto tamanio="sm" peso="semibold" tono="acento">{accion}</Texto>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Sección vacía con explicación y botón (mockup C-24, 3). */
export function SeccionVacia({ titulo, texto, accion, onAccion, testID }: { titulo: string; texto: string; accion: string; onAccion: () => void; testID: string }) {
  const { tokens } = useApariencia();
  return (
    <View testID={testID} style={{ gap: tokens.space2, padding: tokens.space4, borderWidth: 1, borderStyle: "dashed", borderColor: tokens.colorBorderStrong, borderRadius: tokens.radiusLg }}>
      <Texto peso="bold">{titulo}</Texto>
      <Texto tamanio="sm" tono="muted">{texto}</Texto>
      <Boton etiqueta={accion} variante="secundario" onPress={onAccion} />
    </View>
  );
}

const SIN_CONTORNO_WEB = { outlineStyle: "none", outlineWidth: 0 } as unknown as TextStyle;

/** Campo de búsqueda con lupa y "borrar" (C-23 Agregar; C-24 agregar ingrediente). */
export function Buscador({ valor, onCambio, placeholder, etiquetaLimpiar, testID, autoFocus = true }: { valor: string; onCambio: (v: string) => void; placeholder: string; etiquetaLimpiar: string; testID: string; autoFocus?: boolean }) {
  const { tokens, texto: escala } = useApariencia();
  const [foco, setFoco] = useState(autoFocus);
  return (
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
        accessibilityLabel={placeholder}
        testID={testID}
        autoFocus={autoFocus}
        value={valor}
        onChangeText={onCambio}
        onFocus={() => setFoco(true)}
        onBlur={() => setFoco(false)}
        placeholder={placeholder}
        placeholderTextColor={tokens.colorTextSubtle}
        returnKeyType="search"
        autoCorrect={false}
        maxLength={60}
        style={[{ flex: 1, minHeight: tokens.touchPrimary, color: tokens.colorText, fontSize: escala.textMd }, Platform.OS === "web" ? SIN_CONTORNO_WEB : null]}
      />
      {valor ? <BotonIcono icono="close-circle" etiqueta={etiquetaLimpiar} onPress={() => onCambio("")} /> : null}
    </View>
  );
}

/** Celdas de kcal y macros (como la vista previa del detalle). */
export function Valores({ kcal, proteinasG, carbohidratosG, grasasG, fondo }: { kcal: number; proteinasG: number; carbohidratosG: number; grasasG: number; fondo?: string }) {
  const { tokens } = useApariencia();
  const celdas: [string, string, string][] = [
    ["kcal", formatoDecimal(kcal), t("diario.vistaKcal")],
    ["proteinas", formatoDecimal(proteinasG), t("diario.vistaProteinas")],
    ["carbohidratos", formatoDecimal(carbohidratosG), t("diario.vistaCarbohidratos")],
    ["grasas", formatoDecimal(grasasG), t("diario.vistaGrasas")],
  ];
  return (
    <View style={{ flexDirection: "row", gap: tokens.space2 }} accessibilityLiveRegion="polite">
      {celdas.map(([clave, valor, etiqueta]) => (
        <View key={clave} accessible accessibilityLabel={`${valor} ${etiqueta}`} style={{ flex: 1, alignItems: "center", paddingVertical: tokens.space2, borderRadius: tokens.radiusMd, backgroundColor: fondo ?? tokens.colorSurface2 }}>
          <Texto tamanio="lg" peso="bold" testID={`vista-${clave}`}>{valor}</Texto>
          <Texto tamanio="xs" tono="muted">{etiqueta}</Texto>
        </View>
      ))}
    </View>
  );
}

