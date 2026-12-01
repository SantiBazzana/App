import type { ConfigContext, ExpoConfig } from "expo/config";
import { CLIENTE_POR_DEFECTO, clientePorId } from "./clientes/index.ts";

/**
 * Una app por cadena (C-51, D5): APP_CLIENTE elige qué cliente se compila.
 *   APP_CLIENTE=desarrollo-sur pnpm --filter mobile dev
 * La URL y la clave pública de Supabase siguen en EXPO_PUBLIC_SUPABASE_* de cada build.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const cliente = clientePorId(process.env.APP_CLIENTE ?? CLIENTE_POR_DEFECTO);
  return {
    ...config,
    name: cliente.nombreApp,
    slug: cliente.slugExpo,
    scheme: cliente.scheme,
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    userInterfaceStyle: "dark",
    ios: {
      bundleIdentifier: cliente.ios.bundleIdentifier,
      usesAppleSignIn: true,
      icon: "./assets/expo.icon",
    },
    android: {
      package: cliente.android.package,
      adaptiveIcon: {
        backgroundColor: cliente.colorFondo,
        foregroundImage: "./assets/images/android-icon-foreground.png",
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
      },
      predictiveBackGestureEnabled: false,
    },
    web: {
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          backgroundColor: cliente.colorFondo,
          image: "./assets/images/splash-icon.png",
          imageWidth: 76,
        },
      ],
      "expo-secure-store",
      // C-05 (D4): Sign in with Apple nativo (iOS) y Google Sign-In nativo, solo si el cliente
      // tiene sus IDs. Requieren un development build (no funcionan en Expo Go).
      "expo-apple-authentication",
      // C-07: escanear el QR de invitación (texto del permiso que muestra el sistema).
      ["expo-camera", { cameraPermission: "Usamos la cámara solo para escanear el QR de invitación de tu gimnasio." }],
      ...(cliente.google?.iosClientId
        ? [
            [
              "@react-native-google-signin/google-signin",
              { iosUrlScheme: `com.googleusercontent.apps.${cliente.google.iosClientId.replace(".apps.googleusercontent.com", "")}` },
            ] as [string, Record<string, string>],
          ]
        : []),
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      ...config.extra,
      cliente,
    },
  };
};
