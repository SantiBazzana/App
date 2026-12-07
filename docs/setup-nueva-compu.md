# Seguir el proyecto desde otra compu

Guía para dejar una compu nueva (o una cuenta nueva) lista para seguir con los changes. Los pasos básicos del repo están en el [README](../README.md); acá va lo que **no** viaja con el repo.

## Qué viaja solo y qué no

| Viaja con el repo (GitHub) | Hay que rearmarlo en cada compu |
|---|---|
| Código, migraciones y `supabase/seed.sql` | Herramientas (Node, pnpm, Docker, CLIs) |
| `knowledge-base/`, `CHANGES.md`, `CLAUDE.md` / `AGENTS.md` | Archivos `.env*` (claves) |
| `design-system/` y `openspec/` (specs y changes archivados) | Configuración de Claude en `~/.claude/` (instrucciones globales, skills, hook) |
| | Memoria de engram y memorias automáticas de Claude |
| | La base local de Supabase (se recrea con el seed) |

Con el repo solo, una sesión nueva ya sabe en qué estado está el proyecto (`CHANGES.md` y `openspec list`). Lo que se pierde sin los pasos de abajo son los apuntes entre sesiones y las reglas globales de trabajo.

## 1. Antes de irte de esta compu

1. Que no quede nada sin subir: `git status` limpio en cada carpeta de trabajo y las ramas pusheadas.
2. Exportá la memoria de engram:

   ```powershell
   engram export engram-app.json --project app
   ```

   Llevate `engram-app.json` (no lo subas al repo: es tu historial de trabajo).
3. Copiá estas carpetas de `C:\Users\<vos>\.claude\` (o reinstalalas con `active-stack install`, ver paso 4):
   - `CLAUDE.md` (reglas globales: OPSX, governance, flujo de mockups)
   - `skills\` (sdd-orchestrator, design-system, openspec-*, supabase, etc.)
   - `settings.json` (permisos, hooks y reglas que bloquean leer `.env`)
   - `projects\<carpeta-del-proyecto>\memory\` (memorias automáticas: idioma, `npx.cmd`, etc.). El nombre de la carpeta depende de la ruta del repo: si en la compu nueva el repo está en otra ruta, copiá el contenido a la carpeta nueva que cree Claude.
4. Anotá aparte (gestor de contraseñas, no un archivo del repo) los valores de tus `.env*` que no se puedan regenerar, por ejemplo `RESEND_API_KEY` y `MAIL_REMITENTE`.

## 2. Herramientas en la compu nueva

| Herramienta | Para qué |
|---|---|
| Git y [GitHub CLI](https://cli.github.com) (`gh auth login`) | Clonar, pushear y abrir PRs |
| Node.js ≥ 22 y pnpm (versión de `packageManager` en `package.json`) | El monorepo |
| Docker Desktop (con WSL en Windows) | Supabase local |
| CLI de OpenSpec (`openspec`) | Estado de los changes |
| Claude Code (app de escritorio o CLI) | Trabajar con los agentes |
| Expo Go en el teléfono | Probar la app |

> **PowerShell en Windows**: si la política de ejecución bloquea scripts, usá `pnpm.cmd` y `npx.cmd` en lugar de `pnpm` y `npx`.

## 3. Repo y base local

> ⚠️ Cloná en una carpeta local, **fuera de OneDrive** (por ejemplo `C:\dev\App`): la sincronización rompe `node_modules`, Metro y Next.

```powershell
git clone https://github.com/SantiBazzana/App.git C:\dev\App
cd C:\dev\App
pnpm.cmd install
pnpm.cmd db:start
pnpm.cmd db:reset
```

Después creá los `.env*` a partir de `.env.example` (ver el README) y completá:

- Las claves locales de Supabase que imprime `db:start` (o `npx.cmd supabase status`).
- `MAIL_PROVEEDOR`, `RESEND_API_KEY` y `MAIL_REMITENTE` solo si querés mandar mails reales; sin eso, en desarrollo los mails van a Mailpit (`http://127.0.0.1:54324`).

Comprobá que todo anda:

```powershell
pnpm.cmd lint
pnpm.cmd typecheck
pnpm.cmd test
pnpm.cmd test:db
```

## 4. Claude y memoria

1. Instalá el stack de agentes con `active-stack install` (deja `CLAUDE.md` global, skills, hook del orquestador y engram), o copiá lo que llevaste en el paso 1.3.
2. Importá la memoria de engram:

   ```powershell
   engram import engram-app.json
   ```

3. Abrí Claude Code en la carpeta del repo y corré `/sdd-orchestrator` si el hook no lo carga solo.
4. Para saber por dónde seguir: `openspec list` y el próximo change pendiente en [CHANGES.md](../CHANGES.md).

## 5. Si es otra cuenta

- **Claude**: no cambia nada. La configuración y la memoria son locales de la compu, no de la cuenta.
- **GitHub**: la cuenta tiene que tener permiso de escritura en `SantiBazzana/App` (si es otro usuario, agregalo como colaborador en *Settings → Collaborators*). Auto-fix de la app solo funciona en PRs abiertos por la cuenta con la que está logueado `gh`.
- **Resend / Supabase Cloud / Vercel / EAS**: si ya hay cuentas creadas, invitá a la nueva o usá la misma; las claves van solo en los `.env*`, nunca en el repo.

## 6. Probar la app en el teléfono

El teléfono no ve `127.0.0.1` de la compu: hay que apuntar la app a la IP de la compu en la red local (`ipconfig`, la "Dirección IPv4" del Wi-Fi).

```powershell
$env:EXPO_PUBLIC_SUPABASE_URL = "http://<IP-de-la-compu>:54321"
pnpm.cmd --filter mobile dev
```

Escaneá el QR con Expo Go (teléfono y compu en la misma red). Si Windows pregunta por el firewall, permití el acceso en redes privadas. Usuarios de prueba: ver el README (contraseña `Desarrollo123!`, solo base local).
