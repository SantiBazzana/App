import { Stack } from "expo-router";
import { BorradorRutinaProvider } from "@/estado/rutinas";
import { useApariencia } from "@/tema/apariencia";

// Stack de rutinas (C-13 D2): detalle, editor, elegir ejercicios y Explorar. Se entra desde Entrenamiento.
// El borrador del editor vive acá para que lo compartan el editor y la pantalla de elegir ejercicios.
export default function LayoutRutinas() {
  const { tokens } = useApariencia();
  return (
    <BorradorRutinaProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
        <Stack.Screen name="[id]/index" />
        <Stack.Screen name="explorar" />
        <Stack.Screen name="nueva" options={{ presentation: "modal" }} />
        <Stack.Screen name="[id]/editar" options={{ presentation: "modal" }} />
        <Stack.Screen name="elegir-ejercicios" />
      </Stack>
    </BorradorRutinaProvider>
  );
}
