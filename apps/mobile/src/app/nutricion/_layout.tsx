import { Stack } from "expo-router";
import { useApariencia } from "@/tema/apariencia";

// Stack de los objetivos de nutrición (C-22 D8): el cuestionario y "Tus metas". Se entra desde Nutrición.
export default function LayoutNutricion() {
  const { tokens } = useApariencia();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
      <Stack.Screen name="objetivos" />
      <Stack.Screen name="metas" />
    </Stack>
  );
}
