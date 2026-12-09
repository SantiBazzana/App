import Constants from "expo-constants";
import { cliente } from "./cliente";
import { opcionesObservabilidad } from "@app/shared";

/**
 * C-26 (D5): reporte de errores con Sentry, solo si el build trae EXPO_PUBLIC_SENTRY_DSN.
 * La librería se carga recién entonces, así desarrollo y tests no la tocan.
 */
export function iniciarObservabilidad(): void {
  const opciones = opcionesObservabilidad({
    dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
    entorno: process.env.EXPO_PUBLIC_ENTORNO,
    version: Constants.expoConfig?.version ?? "0.0.0",
    cadena: cliente.id,
  });
  if (!opciones) return;
  void import("@sentry/react-native").then((Sentry) => Sentry.init(opciones));
}
