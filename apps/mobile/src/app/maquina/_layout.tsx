import { Stack } from "expo-router";
import { useApariencia } from "@/tema/apariencia";

// Stack del escaneo de máquinas (C-38, design D8): escáner y ficha de la máquina. Se entra desde Entrenamiento.
export default function LayoutMaquina() {
  const { tokens } = useApariencia();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
      <Stack.Screen name="escanear" />
      <Stack.Screen name="[codigo]" />
    </Stack>
  );
}
