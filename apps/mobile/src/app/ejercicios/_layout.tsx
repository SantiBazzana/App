import { Stack } from "expo-router";
import { useApariencia } from "@/tema/apariencia";

// Stack de la biblioteca (C-11 D1): biblioteca, ficha, nuevo y editar. Se entra desde Entrenamiento.
export default function LayoutEjercicios() {
  const { tokens } = useApariencia();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="[id]/index" />
      <Stack.Screen name="nuevo" options={{ presentation: "modal" }} />
      <Stack.Screen name="[id]/editar" options={{ presentation: "modal" }} />
    </Stack>
  );
}
