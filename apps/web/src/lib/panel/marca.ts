import { aplicarMarca, tokensDeTema, type Tema } from "@app/ui-tokens";

export type EstiloDeMarca = Partial<Record<`--brand-${string}`, string>>;

/**
 * Tokens `--brand-*` de la cadena para el contenedor del panel (design D6, RN-TE-03).
 * Sin color (o con uno inválido) no pisa nada: quedan los de la plataforma.
 */
export function estiloDeMarca(color: string | null, tema: Tema): EstiloDeMarca {
  if (!color) return {};
  const marca = aplicarMarca(tokensDeTema(tema), color, tema);
  if (!marca.ok) return {};
  const t = marca.valor.tokens;
  return {
    "--brand-accent": t.brandAccent,
    "--brand-accent-hover": t.brandAccentHover,
    "--brand-on-accent": t.brandOnAccent,
    "--brand-accent-text": t.brandAccentText,
    "--brand-accent-soft": t.brandAccentSoft,
  };
}

/** Inicial de la cadena, para cuando no tiene logo. */
export function inicial(nombre: string): string {
  const primera = Array.from(nombre.trim())[0];
  return primera ? primera.toLocaleUpperCase("es-AR") : "?";
}
