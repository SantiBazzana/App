// Genera src/tokens.generated.ts a partir de design-system/tokens.css (única fuente de verdad).
// Uso: pnpm --filter @app/ui-tokens generar
// Corre con Node directamente (type stripping): solo sintaxis TypeScript borrable.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
export const RUTA_CSS = resolve(AQUI, "../../../design-system/tokens.css");
export const RUTA_SALIDA = resolve(AQUI, "../src/tokens.generated.ts");

const PX_POR_REM = 16;

type ValorToken = string | number;

function quitarComentarios(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

/** Saca los bloques @media (reduced motion, alto contraste): se resuelven en runtime (design.md D7). */
function quitarMedia(css: string): string {
  let salida = "";
  let i = 0;
  while (i < css.length) {
    const inicio = css.indexOf("@media", i);
    if (inicio === -1) {
      salida += css.slice(i);
      break;
    }
    salida += css.slice(i, inicio);
    let j = css.indexOf("{", inicio);
    let profundidad = 1;
    j += 1;
    while (j < css.length && profundidad > 0) {
      if (css[j] === "{") profundidad += 1;
      else if (css[j] === "}") profundidad -= 1;
      j += 1;
    }
    i = j;
  }
  return salida;
}

function bloque(css: string, selector: string): Map<string, string> {
  const declaraciones = new Map<string, string>();
  const escapado = selector.replace(/[[\]"=]/g, (c) => `\\${c}`);
  const match = new RegExp(`${escapado}\\s*\\{([^}]*)\\}`).exec(css);
  if (!match?.[1]) return declaraciones;
  for (const linea of match[1].split(";")) {
    const m = /^\s*(--[\w-]+)\s*:\s*([\s\S]+?)\s*$/.exec(linea);
    if (m?.[1] && m[2]) declaraciones.set(m[1], m[2].replace(/\s+/g, " "));
  }
  return declaraciones;
}

function rgbAModerno(texto: string): string {
  return texto.replace(
    /rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)\s*\)/g,
    (_, r: string, g: string, b: string, a: string) => `rgba(${r}, ${g}, ${b}, ${a})`,
  );
}

function resolverVars(valor: string, crudos: Map<string, string>, nombre: string, visitados: Set<string>): string {
  return valor.replace(/var\((--[\w-]+)\)/g, (_, ref: string) => {
    if (visitados.has(ref)) throw new Error(`Referencia circular en ${nombre} → ${ref}`);
    const crudo = crudos.get(ref);
    if (crudo == null) throw new Error(`${nombre} referencia ${ref}, que no está definida`);
    return resolverVars(crudo, crudos, ref, new Set([...visitados, ref]));
  });
}

function convertir(nombre: string, crudos: Map<string, string>): ValorToken {
  const crudo = crudos.get(nombre) ?? "";
  // calc(Xrem * var(--text-scale)) → tamaño base en px; la escala se aplica en runtime.
  const escalado = /^calc\(\s*([\d.]+)rem\s*\*\s*var\(--text-scale\)\s*\)$/.exec(crudo);
  if (escalado?.[1]) return Number(escalado[1]) * PX_POR_REM;

  const valor = resolverVars(crudo, crudos, nombre, new Set([nombre]));
  let m: RegExpExecArray | null;
  if ((m = /^(-?[\d.]+)px$/.exec(valor))?.[1]) return Number(m[1]);
  if ((m = /^(-?[\d.]+)rem$/.exec(valor))?.[1]) return Number(m[1]) * PX_POR_REM;
  if ((m = /^(-?[\d.]+)ms$/.exec(valor))?.[1]) return Number(m[1]);
  if (/^-?[\d.]+$/.test(valor)) return Number(valor);
  if (/^#[0-9a-fA-F]{3,8}$/.test(valor)) return valor.toLowerCase();
  if (/^rgb\(/.test(valor)) return rgbAModerno(valor);
  // Valores compuestos que se usan como string: familias tipográficas, curvas, sombras y foco.
  if (/^(system-ui|ui-monospace|cubic-bezier\()/.test(valor) || /\dpx\s/.test(valor)) {
    return rgbAModerno(valor);
  }
  throw new Error(`No sé convertir ${nombre}: "${crudo}". Agregá la regla al generador de tokens.`);
}

function camelCase(nombre: string): string {
  return nombre.replace(/^--/, "").replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
}

function resolverTema(crudos: Map<string, string>): Map<string, ValorToken> {
  const tokens = new Map<string, ValorToken>();
  for (const nombre of crudos.keys()) tokens.set(camelCase(nombre), convertir(nombre, crudos));
  return tokens;
}

const literal = (v: ValorToken) => (typeof v === "number" ? String(v) : JSON.stringify(v));

/** Devuelve el contenido de tokens.generated.ts para un CSS dado (puro, testeable). */
export function generarTokensTs(cssFuente: string): string {
  const css = quitarMedia(quitarComentarios(cssFuente));
  const crudosOscuro = bloque(css, ":root");
  const crudosClaro = new Map([...crudosOscuro, ...bloque(css, ':root[data-theme="light"]')]);
  const oscuro = resolverTema(crudosOscuro);
  const claro = resolverTema(crudosClaro);
  const tamanios = [...crudosOscuro]
    .filter(([, v]) => /var\(--text-scale\)/.test(v))
    .map(([k]) => camelCase(k));
  // Tokens no-marca cuyo valor deriva del acento (ej. --macro-kcal, --focus-ring): siguen al gimnasio.
  const derivadosDeAcento = [...crudosClaro]
    .filter(([k, v]) => !k.startsWith("--brand-") && /var\(--brand-accent\)/.test(v))
    .map(([k]) => camelCase(k));

  const lineas: string[] = [
    "// ARCHIVO GENERADO por scripts/generar-tokens.ts desde design-system/tokens.css. NO EDITAR.",
    "// Regenerar con: pnpm --filter @app/ui-tokens generar",
    "",
    "export interface Tokens {",
    ...[...oscuro].map(([k, v]) => `  ${k}: ${typeof v === "number" ? "number" : "string"};`),
    "}",
    "",
    "/** Tema oscuro (por defecto). */",
    "export const tokensOscuro: Tokens = {",
    ...[...oscuro].map(([k, v]) => `  ${k}: ${literal(v)},`),
    "};",
    "",
    "/** Tema claro: hereda del oscuro lo que no redefine. */",
    "export const tokensClaro: Tokens = {",
    ...[...claro].map(([k, v]) => `  ${k}: ${literal(v)},`),
    "};",
    "",
    "/** Tokens de tamaño de texto que dependen de la escala elegida por el socio. */",
    `export const CLAVES_TAMANIO_TEXTO = [${tamanios.map((t) => JSON.stringify(t)).join(", ")}] as const;`,
    "",
    "/** Tokens que no son de marca pero en el CSS derivan de --brand-accent (siguen al gimnasio). */",
    `export const CLAVES_DERIVADAS_DE_ACENTO = [${derivadosDeAcento.map((t) => JSON.stringify(t)).join(", ")}] as const;`,
    "",
  ];
  return lineas.join("\n");
}

// Ejecutado como script (no al importarlo desde los tests).
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(RUTA_SALIDA, generarTokensTs(readFileSync(RUTA_CSS, "utf8")));
  console.log(`Tokens generados en ${RUTA_SALIDA}`);
}
