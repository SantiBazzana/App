import { Stack } from "expo-router";

/** Parte pública (bienvenida e ingreso). La protege Stack.Protected en el layout raíz. */
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
