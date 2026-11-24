# Design

## Context

- El repo es greenfield: solo hay documentación (`knowledge-base/`, `design-system/`, `CHANGES.md`). Motivación en `proposal.md`.
- Estructura objetivo: `knowledge-base/08_arquitectura_propuesta.md` §Estructura de directorios. Stack: DD-01 (Expo), DD-02 (Supabase), DD-09 (pnpm + Turborepo).
- Máquina del usuario (Windows 11, revisada el 2026-11-24):
  - Node 26 y git, instalados.
  - **Sin** pnpm, corepack, Docker, Supabase CLI ni `gh`.
  - El usuario instala Docker Desktop.
  - El repo está dentro de una carpeta sincronizada por **OneDrive**.
- Reglas duras aplicables: 3 (migraciones), 5 (TS estricto, sin `any`), 8 (tests contra base real), 11 (seed ficticio), 13–16 (git).

## Goals / Non-Goals

**Goals:**
- Que `pnpm install && pnpm build && pnpm test` funcione en limpio en Windows y en CI (Linux).
- Base Supabase local reproducible, con pgTAP corriendo desde el primer día.
- Tipos de la base generados y controlados por CI desde el primer día, para que C-02 en adelante solo agregue migraciones.

**Non-Goals:**
- Tablas, RLS o lógica de dominio: eso es C-02 y C-03.
- Tokens del design system en código (C-03) y theming/i18n (C-04).
- Proyecto Supabase en la nube, EAS o despliegue: se configuran en C-26 y C-49.
- Pantallas reales: solo una pantalla inicial vacía por app.

## UI Mockups

- Design system revision: 1
- Decision: no (no UI) — 2026-11-24. Las apps solo muestran una pantalla inicial vacía de scaffolding; no hay cambio visual a revisar.
- Mockups: —
- Approval: —
- Preview: —
- Visual verify: —

## Decisions

### D1 — pnpm instalado globalmente con npm y versión fijada en `packageManager`
Node 26 ya no trae corepack. Se instala con `npm install -g pnpm` y se fija la versión exacta en el campo `packageManager` del `package.json` raíz. Además, `engines.node >= 22`.
- *Alternativas*:
  - `npx pnpm` en cada comando: lento y frágil.
  - corepack como paquete aparte: suma un paso más.

### D2 — `nodeLinker: hoisted` en `pnpm-workspace.yaml`
Es el default de Expo con pnpm. Evita problemas de resolución de Metro con dependencias nativas y reduce los symlinks, lo que suma con OneDrive (ver Riesgos).
- *Alternativa*: instalación aislada (soportada desde SDK 54), más estricta con dependencias fantasma. Se puede migrar después quitando una línea.

### D3 — Apps generadas con los CLIs oficiales y luego ajustadas
- `apps/mobile`: `create-expo-app` con la plantilla TypeScript y Expo Router, en la última versión estable del SDK al momento de aplicar el change.
- `apps/web`: `create-next-app`, con App Router, TypeScript, ESLint, `src/` y **sin Tailwind**. El estilo va con CSS sobre los tokens de `design-system/` (regla 9); Tailwind duplicaría la fuente de verdad de los tokens.

Después de generarlas: se borran los ejemplos de plantilla, cada app extiende el `tsconfig` base y queda una pantalla inicial vacía.
- *Alternativa*: escribir todo a mano. Es más propenso a errores de configuración nativa.

### D4 — Configuración compartida en la raíz
- `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`.
- `eslint.config.mjs` (flat config), con `@typescript-eslint/no-explicit-any: error` (regla 5) y los configs de Expo y Next en sus apps.
- `.prettierrc` en la raíz.

Por ahora no se crea un paquete `packages/config`: con dos apps y dos paquetes, la configuración en la raíz es más simple. Se extrae a un paquete si crece.

### D4b — TypeScript fijado en 6.0.x
Decidido durante el apply (2026-11-24). El tag `latest` de npm es TypeScript 7 (el compilador nativo), pero `typescript-eslint` 8.x solo soporta `>=4.8.4 <6.1.0`. Se fija `typescript@~6.0.3` en todo el monorepo; cuando `typescript-eslint` soporte la 7, se sube en un change propio.

Por el mismo motivo se fija **ESLint 9.x** (`^9.39.5`) en todo el monorepo: `eslint-config-expo` usa `eslint-plugin-react`, que soporta `eslint` hasta `^9.7` y se rompe con ESLint 10 (`context.getFilename is not a function`).

### D5 — Pipeline de Turborepo
Tareas: `build` (depende de `^build`), `lint`, `typecheck`, `test`, `dev` (persistente, sin caché). `test:db` y `db:types` no pasan por Turborepo: son scripts raíz que llaman a la Supabase CLI, porque actúan sobre la base y no sobre un paquete.

### D6 — Supabase CLI como devDependency del repo
- Se agrega `supabase` como devDependency de la raíz y se usa con `pnpm supabase ...`. Así queda una versión fija para todo el equipo y para CI.
- `supabase init` crea `supabase/config.toml`.
- Scripts raíz:
  - `db:start` → `supabase start`
  - `db:reset` → `supabase db reset`
  - `test:db` → `supabase test db`
  - `db:types` → `supabase gen types typescript --local > packages/shared/src/database.types.ts`
- *Alternativa*: instalar la CLI global con scoop. Requiere un paso más en cada máquina y la versión puede variar entre desarrolladores.

### D7 — pgTAP con un test de humo
`supabase/tests/000_smoke.test.sql` activa `pgtap` dentro de la transacción del test y verifica que la extensión responde y que existen los esquemas `public` y `auth`. C-02 agrega los tests reales de RLS en esa misma carpeta.

### D8 — Tipos generados versionados + control de drift en CI
`database.types.ts` se commitea. El job de base de datos en CI regenera los tipos y corre `git diff --exit-code` sobre ese archivo: si alguien cambió una migración sin regenerar los tipos, CI falla.
- *Alternativa*: generarlos en el build. Exigiría tener Docker en cada build.

### D9 — CI con dos jobs en GitHub Actions (ubuntu-latest)
- `checks`: pnpm install con caché, `lint`, `typecheck`, `test` y `build`.
- `database`: `supabase/setup-cli`, `supabase start`, `test:db` y el chequeo de tipos.

Los runners de Ubuntu ya traen Docker. Corre en push a cualquier rama y en pull requests a `main`.

### D10 — Variables de entorno
- `.env.example` en la raíz con todas las variables de `08_arquitectura_propuesta.md` y valores de muestra (`https://xyz.supabase.co`, `replace-me`).
- Cada app lee las suyas con los prefijos `EXPO_PUBLIC_` y `NEXT_PUBLIC_`.
- `.gitignore` ya excluye `.env` y `.env.*` excepto `.env.example`. Se agregan `.expo/`, `.next/`, `.turbo/`, `dist/` y `supabase/.temp/`.

## Risks / Trade-offs

- **[Repo dentro de OneDrive]** Los miles de archivos de `node_modules`, los symlinks y los archivos bloqueados durante la sincronización suelen romper `pnpm install`, Metro y el watcher de Next, además de saturar la sincronización.
  → Mitigación recomendada: mover el repo fuera de OneDrive (por ejemplo, a `C:\dev\App`) **antes** de aplicar el change. Como mínimo, pausar la sincronización mientras se instala. Se documenta en el README.
- **[Docker Desktop en Windows]** Necesita WSL2 y bastante RAM; `supabase start` tarda la primera vez porque descarga imágenes.
  → Se documentan los requisitos. Si Docker no está corriendo, `test:db` falla con un mensaje claro y el resto (`build`, `test`) sigue funcionando sin Docker.
- **[Versiones que se mueven]** Expo, Next y React cambian seguido.
  → Las versiones exactas quedan en el lockfile. `create-expo-app` elige un conjunto compatible y se respeta (`npx expo install --check` en las tareas).
- **[`hoisted` permite dependencias fantasma]** Un paquete puede importar algo que no declaró.
  → ESLint con `import/no-extraneous-dependencies` en `packages/*`.
- **[Sin `gh` CLI]** El agente no puede verificar CI desde la terminal.
  → El usuario lo ve en GitHub, o se instala `gh` más adelante. No bloquea el change.

## Migration Plan

No hay nada desplegado. Para volver atrás alcanza con borrar la rama `change/c-01-foundation-monorepo`.

## Open Questions

- Versión exacta del SDK de Expo y de Next: se toma la última estable al aplicar el change y queda en el lockfile. No cambia specs ni tareas.
