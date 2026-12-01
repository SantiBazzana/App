import { Redirect } from "expo-router";
import { View } from "react-native";
import { useSesion } from "@/estado/sesion";

/** Punto de entrada: decide entre la parte pública y las pestañas según haya sesión. */
export default function Entrada() {
  const { sesion, cargando } = useSesion();
  if (cargando) return <View />;
  return <Redirect href={sesion ? "/inicio" : "/bienvenida"} />;
}
