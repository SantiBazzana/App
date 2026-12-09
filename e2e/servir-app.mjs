// C-26: sirve la web exportada de la app. Expo Router exporta una página por ruta (`/sesion` →
// `sesion.html`); lo que no existe cae en `index.html` y el router del cliente lo resuelve.
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { CARPETA_APP, PUERTO_APP } from "./entorno.mjs";

const raiz = fileURLToPath(CARPETA_APP);
if (!existsSync(join(raiz, "index.html"))) {
  console.error("Falta la web exportada. Corré antes: pnpm --filter @app/e2e preparar");
  process.exit(1);
}

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
};

function archivo(ruta) {
  const limpia = normalize(decodeURIComponent(ruta)).replace(/^([/\\])+/, "");
  if (limpia.startsWith("..")) return null;
  for (const candidato of [limpia, `${limpia}.html`, join(limpia, "index.html")]) {
    const completo = join(raiz, candidato);
    if (existsSync(completo) && statSync(completo).isFile()) return completo;
  }
  return null;
}

createServer((pedido, respuesta) => {
  const ruta = new URL(pedido.url ?? "/", "http://localhost").pathname;
  const encontrado = archivo(ruta) ?? join(raiz, "index.html");
  respuesta.writeHead(200, { "Content-Type": TIPOS[extname(encontrado)] ?? "application/octet-stream" });
  createReadStream(encontrado).pipe(respuesta);
}).listen(PUERTO_APP, "127.0.0.1", () => console.log(`App web en http://127.0.0.1:${PUERTO_APP}`));
