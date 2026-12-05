// Cargador para correr los scripts de `tools/` con el TypeScript nativo de Node (design C-08 D11), sin
// dependencias nuevas. Node solo resuelve imports con la extensión escrita y no conoce los alias de los
// tsconfig, así que este cargador:
//   - traduce `@/…` a `apps/web/src/…` (el alias del panel, para reusar su servicio de plataforma);
//   - si un import relativo no aparece, prueba con `.ts` e `/index.ts`.
import { registerHooks } from "node:module";

const WEB_SRC = new URL("../apps/web/src/", import.meta.url);
const EXTENSIONES = ["", ".ts", "/index.ts"];

registerHooks({
  resolve(especificador, contexto, siguiente) {
    const alias = especificador.startsWith("@/");
    const relativo = alias || especificador.startsWith("./") || especificador.startsWith("../");
    if (!relativo) return siguiente(especificador, contexto);
    const base = alias ? new URL(especificador.slice(2), WEB_SRC).href : especificador;
    let ultimoError: unknown;
    for (const extension of EXTENSIONES) {
      try {
        return siguiente(base + extension, contexto);
      } catch (error) {
        ultimoError = error;
      }
    }
    throw ultimoError;
  },
});
