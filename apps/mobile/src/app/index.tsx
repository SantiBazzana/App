import { Redirect } from "expo-router";
import { View } from "react-native";
import { useCadenaDeLaApp } from "@/estado/cadena-de-la-app";
import { pantallaSegun } from "@/estado/reglas-cadena-de-la-app";
import { useSesion } from "@/estado/sesion";

const DESTINO = {
  "servicio-finalizado": "/servicio-finalizado",
  publica: "/bienvenida",
  "sin-membresia": "/sin-membresia",
  pestanas: "/inicio",
} as const;

/** Punto de entrada: elige la parte de la app según servicio, sesión y membresía (C-51 D7). */
export default function Entrada() {
  const { sesion, cargando } = useSesion();
  const { servicio, membresia } = useCadenaDeLaApp();
  const pantalla = cargando ? "cargando" : pantallaSegun({ servicio, conSesion: !!sesion, membresia });
  if (pantalla === "cargando") return <View />;
  return <Redirect href={DESTINO[pantalla]} />;
}
