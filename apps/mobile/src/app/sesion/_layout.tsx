import * as Notifications from "expo-notifications";
import { Stack } from "expo-router";
import { useApariencia } from "@/tema/apariencia";

// C-16 (D6): con la app abierta, el aviso de fin del descanso igual suena y se ve.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

// La sesión en curso (C-16, D1 y D2): pantalla completa fuera de las pestañas y el selector de ejercicios.
export default function LayoutSesion() {
  const { tokens } = useApariencia();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tokens.colorBg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="elegir-ejercicios" />
      {/* C-17: al terminar, el resumen reemplaza a la sesión; el gesto atrás hace lo mismo que "Listo". */}
      <Stack.Screen name="resumen" />
    </Stack>
  );
}
