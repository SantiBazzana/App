# App de Gimnasios

SaaS multi-gimnasio con marca blanca para que los socios registren entrenamiento y alimentación. App móvil (Expo) para socios, panel web (Next.js) para gimnasios y Supabase como backend.

Contexto completo: [knowledge-base/](knowledge-base/README.md) · Roadmap: [CHANGES.md](CHANGES.md) · Reglas para agentes: [CLAUDE.md](CLAUDE.md)

## Requisitos

| Herramienta | Versión | Cómo instalarla |
|---|---|---|
| Node.js | ≥ 22 | https://nodejs.org |
| pnpm | la fijada en `package.json` (`packageManager`) | `npm install -g pnpm` |
| Docker Desktop | actual, corriendo | https://www.docker.com/products/docker-desktop (en Windows necesita WSL: `wsl --install` como administrador) |

> ⚠️ **No pongas el repo dentro de OneDrive, Dropbox o similares.** La sincronización bloquea archivos de `node_modules` y rompe la instalación, Metro y el servidor de Next. Usá una carpeta local, por ejemplo `C:\dev\App`.

## Primeros pasos

```bash
pnpm install          # instala todo el monorepo
pnpm db:start         # levanta Supabase local (Docker); la primera vez descarga imágenes
cp .env.example .env.local   # completá con los valores que imprimió db:start
pnpm dev              # arranca la web (localhost:3000) y Expo
```

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Servidores de desarrollo (web y móvil) |
| `pnpm build` | Build de todas las apps |
| `pnpm lint` | ESLint en todo el repo (prohíbe `any`) |
| `pnpm typecheck` | TypeScript estricto en todo el repo |
| `pnpm test` | Tests unitarios (Vitest) |
| `pnpm db:start` / `db:stop` | Levanta / apaga Supabase local |
| `pnpm db:reset` | Rehace la base local desde las migraciones + seed |
| `pnpm test:db` | Tests pgTAP contra la base local |
| `pnpm db:types` | Regenera `packages/shared/src/database.types.ts` (correr después de cada migración) |

Una sola app: `pnpm --filter web dev`, `pnpm --filter mobile dev`.

## Estructura

```
apps/
  mobile/          App del socio (Expo + Expo Router)
  web/             Panel del gimnasio (Next.js App Router)
packages/
  shared/          Tipos, esquemas y lógica de dominio compartida
  ui-tokens/       Puente a los tokens del design system
supabase/
  migrations/      Esquema versionado (único camino para cambiar la base)
  functions/       Edge Functions
  tests/           Tests pgTAP
  seed.sql         Datos ficticios de desarrollo
data/importadores/ Scripts de carga de ejercicios y alimentos
design-system/     Tokens, componentes y marca (rev. 1 aprobada)
knowledge-base/    Documentación del dominio
openspec/          Changes y specs (flujo SDD)
```

## CI

Cada push y pull request corre en GitHub Actions: lint, typecheck, tests y build, más un job que levanta Supabase, corre pgTAP y verifica que los tipos de la base estén al día.
