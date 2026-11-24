import { NOMBRE_PAQUETE } from "@app/shared";
import { useTheme } from "expo-router";
import { Text, View } from "react-native";

import { textos } from "@/i18n/es-AR";

// Pantalla inicial vacía de scaffolding. El color sale del tema de navegación hasta tener
// los tokens del design system en C-03/C-04 (regla dura 9).
export default function Inicio() {
  const { colors } = useTheme();
  return (
    <View testID="inicio" accessibilityHint={NOMBRE_PAQUETE}>
      <Text style={{ color: colors.text }}>{textos.inicio.subtitulo}</Text>
    </View>
  );
}
