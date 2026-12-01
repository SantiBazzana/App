import { z } from "zod";

/**
 * Configuración de un cliente (C-51, D5): cada cadena tiene su propia app en las tiendas,
 * generada desde este mismo código. Lo que va acá queda fijo en el build; el color de la
 * plataforma puede actualizarlo después de iniciar sesión.
 */
export const esquemaCliente = z.object({
  /** Identificador interno del cliente (el valor de APP_CLIENTE). */
  id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  /** Nombre visible de la app en el teléfono y en la tienda. */
  nombreApp: z.string().min(1).max(30),
  /** Slug del proyecto de Expo/EAS. */
  slugExpo: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  /** Esquema de deep links. */
  scheme: z.string().regex(/^[a-z][a-z0-9]*$/),
  /** `gimnasio.slug` de la cadena en la base. */
  slugCadena: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  /** Acento de la marca por defecto (antes de iniciar sesión o si el de la base es inválido). */
  colorAcento: z.string().regex(/^#[0-9a-f]{6}$/),
  /** Fondo de la pantalla de inicio y del ícono adaptativo. */
  colorFondo: z.string().regex(/^#[0-9a-f]{6}$/),
  /** Marca provisoria: los assets todavía son de prueba y se ven como tales. */
  provisorio: z.boolean(),
  /**
   * Google Sign-In nativo (C-05, D4). Opcional: sin esto la app no ofrece Google (ni Apple,
   * que solo es obligatorio en iOS cuando se ofrece Google). Los IDs son públicos (no son secretos).
   */
  google: z
    .object({
      webClientId: z.string().endsWith(".apps.googleusercontent.com"),
      iosClientId: z.string().endsWith(".apps.googleusercontent.com").optional(),
    })
    .optional(),
  ios: z.object({ bundleIdentifier: z.string().regex(/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$/) }),
  android: z.object({ package: z.string().regex(/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/) }),
});

export type Cliente = z.infer<typeof esquemaCliente>;
