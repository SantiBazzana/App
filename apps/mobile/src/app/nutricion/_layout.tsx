import { Stack } from "expo-router";
import { useApariencia } from "@/tema/apariencia";

// Stack de Nutrición: el cuestionario y "Tus metas" (C-22 D8), agregar, detalle y carga rápida del diario (C-23),
// y los alimentos y recetas propios (C-24).
export default function LayoutNutricion() {
  const { tokens } = useApariencia();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
      <Stack.Screen name="objetivos" />
      <Stack.Screen name="metas" />
      <Stack.Screen name="agregar" />
      <Stack.Screen name="alimento" />
      <Stack.Screen name="carga-rapida" />
      <Stack.Screen name="mis-alimentos" />
      <Stack.Screen name="alimento-propio" />
      <Stack.Screen name="escanear" />
      <Stack.Screen name="receta" />
      <Stack.Screen name="detalle-receta" />
      <Stack.Screen name="historial" />
      <Stack.Screen name="foto" />
      <Stack.Screen name="foto-resultado" />
      <Stack.Screen name="mis-comidas" />
      <Stack.Screen name="comida" />
      <Stack.Screen name="nutricionista" />
      <Stack.Screen name="mi-dieta" />
    </Stack>
  );
}
