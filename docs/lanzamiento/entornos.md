# Entornos: staging y producción

Runbook para crear la infraestructura de la plataforma y desplegarla. Lo preparó C-26; se ejecuta cuando haya cuentas (C-49). Hay dos entornos iguales: **staging** (pruebas con datos ficticios) y **production**.

| Pieza | Dónde vive | Quién la despliega |
|---|---|---|
| Base, Auth, Storage, Edge Functions, `pg_cron` | Un proyecto de Supabase Cloud por entorno | `.github/workflows/deploy.yml` |
| Panel web (Next.js) | Un proyecto de Vercel, con sus entornos Preview y Production | `.github/workflows/deploy.yml` |
| App de cada cadena | EAS (un build por cliente, DD-13) | `eas build` a mano (ver [tiendas.md](tiendas.md)) |
| Errores | Sentry: un proyecto para la app y otro para el panel | Se reportan solos cuando hay DSN |

## 1. Supabase Cloud

Por cada entorno:

1. Crear el proyecto en <https://supabase.com/dashboard>. La región se decide en C-49 (la más cercana a los socios; para Argentina, `sa-east-1`). Guardar la contraseña de la base en el gestor de contraseñas.
2. **Auth → URL Configuration**: `Site URL` = la URL del panel del entorno; agregar a `Redirect URLs` los `scheme://` de las apps de cada cliente (`apps/mobile/clientes/*.ts`).
3. **Auth → SMTP**: configurar el proveedor de mail del entorno (en local es Mailpit). Sin SMTP propio, Supabase limita los mails por hora.
4. **Auth → Providers**: Google y Apple con los ids de cada cliente (C-05), si se usan.
5. **Auth → Emails → Templates**: las plantillas no se suben con `deploy.yml`. Copiar a mano las de `supabase/templates/` con los asuntos de `supabase/config.toml`: «Confirm signup» (`confirmacion.html`), «Reset password» (`recuperacion.html`) y «Magic link» (`ingreso-profesional.html`). Todas llevan `{{ .Token }}`.
6. No tocar el esquema desde el dashboard (regla dura 3): todo entra por `supabase db push` desde el workflow.
7. Después del primer despliegue, cargar una sola vez los secretos de Vault que usan las limpiezas programadas (detalle en [../edge-functions.md](../edge-functions.md)):

   ```sql
   select vault.create_secret('https://<proyecto>.supabase.co/functions/v1', 'url_funciones');
   select vault.create_secret('<clave larga y aleatoria>', 'clave_limpieza');
   ```

8. Crear la primera cadena con `pnpm tools:crear-gimnasio` o desde `/plataforma` (ver `apps/mobile/clientes/ALTA_DE_CLIENTE.md`). **Nunca** correr el seed fuera de local.

## 2. Vercel (panel)

1. Crear el proyecto apuntando a `apps/web` (Root Directory) con framework Next.js.
2. Variables por entorno (Preview = staging, Production = producción):

   | Variable | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Del proyecto de Supabase del entorno |
   | `SUPABASE_SERVICE_ROLE_KEY` | Del proyecto de Supabase del entorno. **Sensible**: solo servidor |
   | `NEXT_PUBLIC_ENTORNO` | `staging` o `production` |
   | `NEXT_PUBLIC_SENTRY_DSN` | DSN del proyecto de Sentry del panel (opcional) |
   | `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT_WEB` | Para subir sourcemaps (opcional, ver §5) |

3. Desactivar los deploys automáticos por push si se quiere que todo pase por el workflow.

## 3. GitHub: environments y secretos

En **Settings → Environments** crear `staging` y `production`. En `production`, activar *Required reviewers*. Secretos de cada environment:

| Secreto | De dónde sale |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Token personal de Supabase (Account → Access Tokens) |
| `SUPABASE_PROJECT_ID` | Ref del proyecto del entorno |
| `SUPABASE_DB_PASSWORD` | Contraseña de la base del entorno |
| `VERCEL_TOKEN` | Token de Vercel |
| `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | `vercel link` o Settings del proyecto |

El workflow falla al principio, con la lista de lo que falta, si algún secreto no está.

## 4. Desplegar

**Actions → Despliegue → Run workflow**, elegir el entorno. El workflow:

1. Valida los secretos.
2. `supabase link` + `supabase db push` (solo migraciones; nunca reset ni seed).
3. `supabase functions deploy` (las cuatro funciones de `supabase/functions/`).
4. `vercel pull` + `vercel build` + `vercel deploy --prebuilt` (con `--prod` en producción).

Orden recomendado: siempre staging primero, probar con una invitación ficticia y después producción.

## 5. EAS (app) y Sentry

- Variables de EAS por entorno (`eas env:create`, entornos `development`, `preview`, `production` de `apps/mobile/eas.json`): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` y, si se usa Sentry, `EXPO_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT` y `SENTRY_AUTH_TOKEN` (secreto). `EXPO_PUBLIC_ENTORNO` ya lo pone cada perfil.
- **Sentry** queda apagado mientras no haya DSN. Para subir sourcemaps hace falta el binario de `@sentry/cli`: hoy está deshabilitado en `pnpm-workspace.yaml` (`allowBuilds: "@sentry/cli": false`). Para los builds que suban sourcemaps, cambiarlo a `true` y volver a instalar.
- Los eventos de Sentry pasan por el filtro de privacidad de `@app/shared` (`filtrarEvento`): solo el id del usuario, sin emails, sin cuerpos de pedidos y sin datos de alimentación.

## Variables de entorno nuevas (C-26)

Sumar a `.env.example`, sin valores reales:

```bash
# Entorno del build (Sentry): development | staging | production
EXPO_PUBLIC_ENTORNO=development
NEXT_PUBLIC_ENTORNO=development
# Sentry: sin DSN no se reporta nada
EXPO_PUBLIC_SENTRY_DSN=
NEXT_PUBLIC_SENTRY_DSN=
# Solo para subir sourcemaps (CI/EAS/Vercel). SENTRY_AUTH_TOKEN es sensible.
SENTRY_ORG=
SENTRY_PROJECT=
SENTRY_PROJECT_WEB=
SENTRY_AUTH_TOKEN=
```
