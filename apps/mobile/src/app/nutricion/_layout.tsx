import { Stack } from "expo-router";
import { useApariencia } from "@/tema/apariencia";

// Stack de Nutrición: el cuestionario y "Tus metas" (C-22 D8), y agregar, detalle y carga rápida del diario (C-23).
export default function LayoutNutricion() {
  const { tokens } = useApariencia();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
      <Stack.Screen name="objetivos" />
      <Stack.Screen name="metas" />
      <Stack.Screen name="agregar" />
      <Stack.Screen name="alimento" />
      <Stack.Screen name="carga-rapida" />
    </Stack>
  );
}
