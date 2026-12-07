import { z } from "zod";
import { categoriaAlimentoSchema } from "../dominio/enums";
import { advertenciaKcalMacros } from "../validacion/alimento";

/**
 * Alimento global que entra por el importador (C-21, design D6). Mismos rangos que la base (C-20):
 * la base vuelve a validar al cargar.
 */

/** Igual que `privado.normalizar` de la base: minúsculas, sin acentos y espacios simples. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const valor = (max: number) => z.number().min(0).max(max);
const opcional = (max: number) => valor(max).nullable();

export const porcionImportadaSchema = z.object({
  nombre: z.string().trim().min(1).max(40),
  gramos: z.number().gt(0).max(5000),
});

export const alimentoImportadoSchema = z
  .object({
    fuente: z.enum(["usda", "plataforma"]),
    fuenteRef: z.string().trim().min(1).max(100),
    nombre: z.string().trim().min(1).max(120),
    categoria: categoriaAlimentoSchema,
    sinonimos: z.array(z.string().trim().min(1).max(60)).max(10),
    kcal: valor(900),
    proteinas: valor(100),
    carbohidratos: valor(100),
    grasas: valor(100),
    fibra: opcional(100),
    azucares: opcional(100),
    sodioMg: opcional(100000),
    porciones: z.array(porcionImportadaSchema),
  })
  .superRefine((a, ctx) => {
    const vistos = new Set<string>();
    for (const p of a.porciones) {
      const clave = normalizarTexto(p.nombre);
      if (vistos.has(clave)) {
        ctx.addIssue({ code: "custom", path: ["porciones"], message: `Porción repetida: ${p.nombre}` });
      }
      vistos.add(clave);
    }
  });

export type AlimentoImportado = z.infer<typeof alimentoImportadoSchema>;

export interface FueraDeMargen {
  fuente: AlimentoImportado["fuente"];
  fuenteRef: string;
  nombre: string;
  diferenciaPorcentaje: number | null;
}

/**
 * RN-AL-04 aplicado al catálogo: los alimentos cuyas kcal se alejan más del 15 % de las que surgen
 * de sus macros. `excepciones` va por `fuente:fuenteRef`, con el motivo (por ejemplo, alcohol).
 */
export function fueraDeMargen(
  alimentos: readonly AlimentoImportado[],
  excepciones: Readonly<Record<string, string>>,
): FueraDeMargen[] {
  return alimentos
    .filter((a) => !(`${a.fuente}:${a.fuenteRef}` in excepciones))
    .map((a) => ({
      a,
      advertencia: advertenciaKcalMacros({
        kcal: a.kcal,
        proteinasG: a.proteinas,
        carbohidratosG: a.carbohidratos,
        grasasG: a.grasas,
      }),
    }))
    .filter(({ advertencia }) => advertencia.advertir)
    .map(({ a, advertencia }) => ({
      fuente: a.fuente,
      fuenteRef: a.fuenteRef,
      nombre: a.nombre,
      diferenciaPorcentaje: advertencia.diferenciaPorcentaje,
    }));
}
