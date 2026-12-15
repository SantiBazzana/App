// Funciones sociales (C-46): lo que devuelven las RPC sociales. La base decide quién ve qué; acá
// solo se valida la forma. Las publicaciones tienen campos cerrados y nunca texto de personas.

import { z } from "zod";
import { aliasSchema } from "../desafios";

/** Mismo formato que el alias de los desafíos, pero es otro dato (design D1). */
export const aliasSocialSchema = aliasSchema;
export const MIN_BUSQUEDA_SOCIAL = 3;
export const TAMANO_FEED = 20;

const cantidad = z.number().int().nonnegative();

export const perfilPropioSchema = z
  .object({ id: z.uuid(), alias: z.string(), seguidores: cantidad, seguidos: cantidad, bloqueados: cantidad })
  .nullable();
export type PerfilSocialPropio = NonNullable<z.output<typeof perfilPropioSchema>>;

export const perfilAjenoSchema = z.object({
  id: z.uuid(),
  alias: z.string(),
  seguidores: cantidad,
  seguidos: cantidad,
  loSigo: z.boolean(),
  esMio: z.boolean(),
});
export type PerfilSocialAjeno = z.output<typeof perfilAjenoSchema>;

export const resultadosBusquedaSchema = z.array(
  z
    .object({ id: z.uuid(), alias: z.string(), lo_sigo: z.boolean() })
    .transform(({ id, alias, lo_sigo }) => ({ id, alias, loSigo: lo_sigo })),
);
export type ResultadoBusquedaSocial = z.output<typeof resultadosBusquedaSchema>[number];

export const listaPerfilesSchema = z.array(z.object({ id: z.uuid(), alias: z.string() }));
export type PerfilEnLista = z.output<typeof listaPerfilesSchema>[number];

const datosLogro = z.object({ clave: z.string(), ganadoEl: z.iso.date() });
const datosEntrenamiento = z.object({
  fecha: z.iso.date(),
  duracionS: cantidad,
  ejercicios: cantidad,
  series: cantidad,
  volumenKg: z.number().nonnegative(),
  records: cantidad,
});
export type DatosLogro = z.output<typeof datosLogro>;
export type DatosEntrenamiento = z.output<typeof datosEntrenamiento>;

const comun = {
  id: z.uuid(),
  perfil_id: z.uuid(),
  alias: z.string(),
  mia: z.boolean(),
  creado_en: z.string(),
};

export const itemFeedSchema = z
  .discriminatedUnion("tipo", [
    z.object({ ...comun, tipo: z.literal("logro"), datos: datosLogro }),
    z.object({ ...comun, tipo: z.literal("entrenamiento"), datos: datosEntrenamiento }),
  ])
  .transform(({ perfil_id, creado_en, ...resto }) => ({ ...resto, perfilId: perfil_id, creadoEn: creado_en }));
export type ItemFeed = z.output<typeof itemFeedSchema>;

/** Una app vieja saltea los tipos que no conoce en vez de romper todo el feed. */
export const feedSchema = z.array(z.unknown()).transform((filas) =>
  filas.flatMap((f) => {
    const r = itemFeedSchema.safeParse(f);
    return r.success ? [r.data] : [];
  }),
);

const publicacionId = z.uuid().nullable();
export const vistaPreviaSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("logro"), datos: datosLogro, publicacionId }),
  z.object({ tipo: z.literal("entrenamiento"), datos: datosEntrenamiento, publicacionId }),
]);
export type VistaPreviaPublicacion = z.output<typeof vistaPreviaSchema>;
export type TipoPublicacion = VistaPreviaPublicacion["tipo"];
