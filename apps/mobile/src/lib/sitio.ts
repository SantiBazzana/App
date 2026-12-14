/** Dirección pública del sitio web (C-52, C-31): pedidos al tutor y enlaces compartidos. Vacía si no está configurada. */
export const SITIO = (process.env.EXPO_PUBLIC_SITIO_URL ?? (__DEV__ ? "http://localhost:3000" : "")).replace(/\/+$/, "");
