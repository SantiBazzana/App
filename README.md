# App de Gimnasios

SaaS multi-gimnasio con marca blanca para que los socios registren entrenamiento y alimentación. App móvil (Expo) para socios, panel web (Next.js) para gimnasios y Supabase como backend.

Contexto completo: [knowledge-base/](knowledge-base/README.md) · Roadmap: [CHANGES.md](CHANGES.md) · Reglas para agentes: [CLAUDE.md](CLAUDE.md) · Otra compu: [docs/setup-nueva-compu.md](docs/setup-nueva-compu.md)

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

## Usuarios de prueba (base local)

`pnpm db:reset` carga datos **ficticios** desde `supabase/seed.sql`. Todos los usuarios usan la contraseña de desarrollo **`Desarrollo123!`**, que solo existe en la base local y no es una credencial real.

| Email | Rol |
|---|---|
| `superadmin@ejemplo.test` | Superadministrador de la plataforma |
| `jefe.norte@ejemplo.test` | Jefe de Administradores de Cadena Norte |
| `jefe.sur@ejemplo.test` | Jefa de Administradores de Cadena Sur |
| `admin.centro1@ejemplo.test`, `admin.centro2@ejemplo.test` | Admins de la sede Centro (dos en la misma sede) |
| `admin.norte@ejemplo.test` | Admin de la sede Norte |
| `entrenador.dos@ejemplo.test` | Entrenador en Centro y Norte (y socio de Cadena Norte) |
| `entrenador.centro@ejemplo.test` | Entrenadora solo en Centro |
| `socio.centro@ejemplo.test`, `socio.norte@ejemplo.test` | Socios con sede habitual Centro y Norte |
| `socio.menor@ejemplo.test` | Socio menor de edad (Centro) |
| `socio.dos.cadenas@ejemplo.test` | Socia de Cadena Norte y de Cadena Sur |
| `socio.sur@ejemplo.test` | Socio de Cadena Sur |
| `profesional@ejemplo.test` | Profesional (nutricionista) en Cadena Norte |
| `socio.baja@ejemplo.test` | Socio dado de baja |
| `sin.gimnasio@ejemplo.test` | Registrado sin ninguna cadena |

Cadenas: **Cadena Norte** (sedes Centro, Norte y Vieja, esta última cerrada) y **Cadena Sur** (sede Única). Códigos de invitación de ejemplo: `CNTRA226`, `NRTEA226` y `SURXA226`.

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
