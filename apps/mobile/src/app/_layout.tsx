import { DarkTheme, ThemeProvider } from "expo-router";
import { Stack } from "expo-router/stack";

import { textos } from "@/i18n/es-AR";

// Layout raíz mínimo. Navegación con 4 pestañas, theming por gimnasio e i18n completo llegan en C-04.
export default function RootLayout() {
  return (
    <ThemeProvider value={DarkTheme}>
      <Stack>
        <Stack.Screen name="index" options={{ title: textos.inicio.titulo }} />
      </Stack>
    </ThemeProvider>
  );
}
