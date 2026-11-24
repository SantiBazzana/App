# Proposal

## Why

El repo hoy solo tiene documentación (KB, design system, roadmap). Los 48 changes siguientes necesitan una base común: dónde vive cada app, cómo se instala, compila y testea todo con un comando, y una base de datos local para probar RLS contra Postgres real (regla dura 8). Es el primer change del camino crítico y no depende de nada.

## What Changes

- Monorepo con pnpm workspaces y Turborepo:
  - `apps/mobile`: Expo + Expo Router, con una pantalla vacía.
  - `apps/web`: Next.js App Router, con una pantalla vacía.
  - `packages/shared`: tipos y lógica de dominio (vacío salvo los tipos generados y un test de humo).
  - `packages/ui-tokens`: paquete reservado, que C-03 completa.
  - `supabase/` (migraciones, funciones, tests y seed).
  - `data/importadores/`.
- Configuración común:
  - TypeScript estricto en todo el repo (regla 5).
  - ESLint y Prettier.
  - Vitest en `packages/shared`.
  - Scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:db` y `db:types` orquestados por Turborepo.
- Supabase CLI inicializado con un proyecto local sobre Docker, pgTAP disponible y un test de humo de base de datos.
- Tipos de la base generados con `supabase gen types` hacia `packages/shared`, con un chequeo que falla si quedan desactualizados.
- `.env.example` con todas las variables de `knowledge-base/08_arquitectura_propuesta.md`, sin valores reales. Los `.env` reales quedan ignorados por git.
- CI en GitHub Actions: lint, typecheck, test y build, más un job de base de datos que levanta Supabase local, corre pgTAP y verifica los tipos generados.
- `README.md` raíz con requisitos (Node, pnpm, Docker Desktop) y los comandos para arrancar.

## Capabilities

### New Capabilities
- `plataforma-de-desarrollo`: cómo se instala, compila, testea y verifica el proyecto (comandos únicos, entorno local de base de datos, manejo de variables de entorno sin secretos y controles automáticos de CI).

### Modified Capabilities
(ninguna)

## Impact

- **Código nuevo**: estructura completa del monorepo; todavía no hay lógica de negocio.
- **Dependencias nuevas**:
  - Herramientas: pnpm, turbo, typescript, eslint, prettier, vitest, supabase CLI.
  - Frameworks: expo, expo-router, next, react, react-native.
- **Requisitos de la máquina**: Node ≥ 22 (instalado: 26), pnpm (hay que instalarlo; Node 26 ya no trae corepack) y Docker Desktop (lo instala el usuario).
- **CI**: primer workflow en `.github/workflows/`.
- **Sin cambios de comportamiento para usuarios finales**: no hay pantallas reales ni datos todavía. Governance BAJO.
