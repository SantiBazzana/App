import type { z } from "zod";

/**
 * Campos (primer nivel) que fallaron en una validación, para marcar el input correcto en la UI.
 * Incluye los campos que el esquema no admite (`unrecognized_keys`).
 */
export function camposConError(resultado: z.ZodSafeParseResult<unknown>): string[] {
  if (resultado.success) return [];
  const campos: string[] = [];
  for (const issue of resultado.error.issues) {
    const nombres =
      issue.code === "unrecognized_keys" ? issue.keys : [issue.path[0]].filter((p) => p != null);
    for (const nombre of nombres) {
      const texto = String(nombre);
      if (!campos.includes(texto)) campos.push(texto);
    }
  }
  return campos;
}
