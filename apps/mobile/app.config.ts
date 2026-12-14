import type { ConfigContext, ExpoConfig } from "expo/config";
import { CLIENTE_POR_DEFECTO, clientePorId } from "./clientes/index.ts";

/**
 * Una app por cadena (C-51, D5): APP_CLIENTE elige qué cliente se compila.
 *   APP_CLIENTE=desarrollo-sur pnpm --filter mobile dev
 * La URL y la clave pública de Supabase siguen en EXPO_PUBLIC_SUPABASE_* de cada build.
 */
// Texto del permiso de cámara (iOS tiene uno solo): QR de invitación (C-07) y foto de ejercicios (C-11).
const CAMARA = "Usamos la cámara para escanear el QR de invitación de tu gimnasio, sacar la foto de tus ejercicios y, si querés, fotografiar tus platos.";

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
      // C-26: en la web las pantallas se bajarían por partes a medida que se abren; sin conexión la
      // siguiente pantalla no carga. Un solo paquete, como en el teléfono, para la demo y el E2E offline.
      ["expo-router", { asyncRoutes: { web: false } }],
      [
        "expo-splash-screen",
        {
          backgroundColor: cliente.colorFondo,
          image: "./assets/images/splash-icon.png",
          imageWidth: 76,
        },
      ],
      "expo-secure-store",
      // C-15: base local de entrenamientos (SQLite).
      "expo-sqlite",
      // C-19: compartir el CSV del historial con la hoja del sistema.
      "expo-sharing",
      // C-05 (D4): Sign in with Apple nativo (iOS) y Google Sign-In nativo, solo si el cliente
      // tiene sus IDs. Requieren un development build (no funcionan en Expo Go).
      "expo-apple-authentication",
      // C-07: escanear el QR de invitación (texto del permiso que muestra el sistema).
      // C-11: la misma cámara saca la foto opcional de un ejercicio personal (un solo texto de permiso en iOS).
      ["expo-camera", { cameraPermission: CAMARA }],
      [
        "expo-image-picker",
        {
          photosPermission: "Usamos solo las fotos que elegís: la imagen de un ejercicio que creás o el plato que querés analizar.",
          cameraPermission: CAMARA,
          microphonePermission: false,
        },
      ],
      // C-16 (D6): aviso de fin del descanso con la app en segundo plano o cerrada.
      ["expo-notifications", { color: cliente.colorFondo }],
      ...(cliente.google?.iosClientId
        ? [
            [
              "@react-native-google-signin/google-signin",
              { iosUrlScheme: `com.googleusercontent.apps.${cliente.google.iosClientId.replace(".apps.googleusercontent.com", "")}` },
            ] as [string, Record<string, string>],
          ]
        : []),
      // C-26 (D5): sourcemaps de Sentry, solo en los builds de EAS que tienen la organización cargada.
      ...(process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
        ? [["@sentry/react-native/expo", { organization: process.env.SENTRY_ORG, project: process.env.SENTRY_PROJECT }] as [
            string,
            Record<string, string>,
          ]]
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
