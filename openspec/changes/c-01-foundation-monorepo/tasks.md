# Tasks

> Rama: `change/c-01-foundation-monorepo`. Governance BAJO. Sin mockup (no UI).
> Prerrequisitos del usuario: Docker Desktop instalado y corriendo; idealmente, el repo fuera de OneDrive (design.md, Riesgos).

## 1. Herramientas y raíz del monorepo

- [x] 1.1 Instalar pnpm global (`npm install -g pnpm`) y verificar con `pnpm -v`
- [x] 1.2 Crear `package.json` raíz (privado, `packageManager` con la versión exacta de pnpm, `engines.node >= 22`, scripts `dev`, `build`, `lint`, `typecheck`, `test`, `format`) y `pnpm-workspace.yaml` (`apps/*`, `packages/*`, `nodeLinker: hoisted`); verificar con `pnpm install` sin errores
- [x] 1.3 Agregar `turbo` y crear `turbo.json` con las tareas `build` (`dependsOn ^build`), `lint`, `typecheck`, `test` y `dev` (persistente, sin caché); verificar con `pnpm turbo run lint --dry-run`
- [x] 1.4 Crear `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, `noImplicitOverride`), `eslint.config.mjs` con `no-explicit-any: error` e `import/no-extraneous-dependencies`, y `.prettierrc`; ampliar `.gitignore` (`.expo/`, `.next/`, `.turbo/`, `dist/`, `supabase/.temp/`); verificar que un archivo de prueba con `any` hace fallar `pnpm lint` y después borrarlo

## 2. Paquetes compartidos

- [x] 2.1 Crear `packages/shared` (TypeScript, `tsconfig` que extiende la base, export de `src/index.ts`, Vitest) con un test de humo; verificar con `pnpm --filter @app/shared test` en verde
- [x] 2.2 Crear `packages/ui-tokens` como paquete vacío con su `README` (lo completa C-03); verificar que `pnpm typecheck` y `pnpm lint` lo incluyen sin errores (los paquetes se consumen como fuente TS y no tienen `build` propio)

## 3. App web (Next.js)

- [x] 3.1 Generar `apps/web` con `create-next-app` (App Router, TypeScript, ESLint, `src/`, sin Tailwind), quitar el contenido de ejemplo y dejar una página inicial vacía que importe `@app/shared`; verificar con `pnpm --filter web build` en verde
- [x] 3.2 Alinear `apps/web` con el `tsconfig` base y el ESLint raíz; verificar con `pnpm --filter web lint` y `typecheck` en verde
- [x] 3.3 Arrancar `pnpm --filter web dev` y verificar en el navegador que localhost responde con la página inicial y sin errores en consola

## 4. App móvil (Expo)

- [x] 4.1 Generar `apps/mobile` con `create-expo-app` (plantilla TypeScript + Expo Router, último SDK estable), quitar las pantallas de ejemplo y dejar una ruta inicial vacía que importe `@app/shared`; verificar con `npx expo install --check` sin conflictos
- [x] 4.2 Alinear `apps/mobile` con el `tsconfig` base y el ESLint raíz, y agregar el script `build` (`expo export --platform web`) para que entre en el pipeline; verificar con `pnpm --filter mobile lint`, `typecheck` y `build` en verde
- [x] 4.3 Arrancar `pnpm --filter mobile dev` y verificar que la ruta inicial se renderiza en web (y en Expo Go si hay un dispositivo a mano) sin errores

## 5. Supabase local y pgTAP

- [x] 5.1 Agregar `supabase` como devDependency de la raíz, correr `pnpm supabase init` y crear `supabase/migrations/`, `supabase/functions/`, `supabase/tests/` y `supabase/seed.sql` (vacío, con un comentario sobre la regla de datos ficticios); verificar que existe `supabase/config.toml`
- [x] 5.2 Agregar los scripts raíz `db:start`, `db:stop`, `db:reset`, `test:db` y `db:types`; verificar que `pnpm db:start` levanta la base local (requiere Docker)
- [x] 5.3 Escribir `supabase/tests/000_smoke.test.sql` (pgTAP: extensión activa, esquemas `public` y `auth` presentes); verificar con `pnpm test:db` en verde
- [x] 5.4 Generar `packages/shared/src/database.types.ts` con `pnpm db:types`, exportarlo desde `@app/shared` y verificar que `pnpm typecheck` sigue en verde
- [x] 5.5 Crear `data/importadores/` con un `README` que explique su uso futuro (C-10, C-21); verificar que el archivo existe

## 6. Entorno, CI y documentación

- [x] 6.1 Crear `.env.example` con todas las variables de `knowledge-base/08_arquitectura_propuesta.md` y valores de muestra no sensibles; verificar contra la tabla y con `git status` que un `.env` de prueba queda ignorado
- [x] 6.2 Crear `.github/workflows/ci.yml` con el job `checks` (install con caché, lint, typecheck, test, build) y el job `database` (CLI del repo vía `pnpm db:start`, `test:db`, `db:types` + `git diff --exit-code`); verificar la sintaxis con `npx action-validator` o con la primera ejecución en GitHub después del push
- [x] 6.3 Escribir `README.md` raíz: requisitos (Node ≥ 22, pnpm, Docker Desktop), advertencia sobre OneDrive, comandos (`install`, `dev`, `build`, `test`, `db:*`) y estructura; verificar siguiendo el README en una terminal limpia

## 7. Verificación integral

- [x] 7.1 Desde una instalación limpia (borrar `node_modules`, `.turbo`, `.next`, `dist` y `.expo` + `pnpm install --frozen-lockfile`; no `git clean -xfd`, que borraría archivos sin commitear), correr `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db`; verificar que todo termina con código 0
- [x] 7.2 Correr `openspec validate c-01-foundation-monorepo --strict` y verificar que pasa

## Workflow follow-up

- Commit con Conventional Commits (`chore(c-01): ...`) y push de la rama, solo cuando el usuario lo pida (reglas 13–16).
- Verificar el primer run de CI en GitHub.
- Archivar el change (`openspec-archive-change`) y marcar `[x]` en C-01 dentro de `CHANGES.md`.
