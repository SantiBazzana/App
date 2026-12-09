# Proposal

## Why

La Fase 1 (MVP) tiene todas sus funciones hechas (C-01 a C-25, C-51 y C-53; C-52 sigue aparte), pero todavía no se puede lanzar: no hay una prueba sistemática de que ninguna tabla filtra datos entre cadenas o roles, no hay pruebas de punta a punta, no hay entornos de staging y producción, ni builds de tienda, ni observabilidad de errores. Además quedaron pendientes del MVP la limpieza de fotos huérfanas de `ejercicios-media` (C-11 D6), la decisión de cifrado en reposo (PA-10) y la revisión del aviso de salud (RN-PV-06). C-26 cierra la Fase 1 y es el paso previo a C-49 en el camino crítico.

## What Changes

El change se parte en dos bloques, porque una parte se hace en el repo y otra necesita cuentas o acciones del usuario.

**Bloque A — en el repo (lo hace el agente, con TDD):**
- **Matriz de acceso pgTAP**: un test que recorre *todas* las tablas de `public` y, para cada rol (anónimo, socio, entrenador, admin de sede, Jefe de Administradores, superadmin) y para otra cadena, compara el acceso real (select, insert, update, delete) contra una matriz esperada declarada en el test. Una tabla nueva que no figure en la matriz hace fallar el test. Lo mismo para los buckets de Storage.
- **Pruebas de humo de punta a punta** con Playwright: alta por invitación, sesión de entrenamiento sin conexión que sincroniza al volver, comida manual, exportación del historial y de los datos, y borrado de la cuenta. Corren contra Supabase local y la web de Expo (y el panel) en un job nuevo de CI.
- **Limpieza de fotos huérfanas** de `ejercicios-media`: una función SQL lista las fotos que ningún ejercicio no borrado usa (con un margen de gracia para las recién subidas), una Edge Function las borra con la API de Storage y pg_cron la dispara una vez por día. Mismo patrón que `limpiar-exportaciones` (C-25).
- **Aviso de salud (RN-PV-06)**: hoy solo se ve en "Antes de empezar". Se suma en Nutrición (objetivos y metas) y en Perfil → Legal, y en el panel donde corresponda. Es visual: lleva mockup aprobado antes de implementarlo.
- **Observabilidad**: Sentry en la app (`@sentry/react-native`) y en el panel (`@sentry/nextjs`), apagado si no hay DSN, con depuración de datos personales y sin enviar datos de alimentación ni de salud (`beforeSend` con lista blanca).
- **Builds y despliegue preparados**: `eas.json` con perfiles `development`, `preview` (staging) y `production` por cliente (DD-13), workflows de GitHub para desplegar migraciones y funciones a Supabase y la web a Vercel por entorno, todos protegidos por *environments* de GitHub y que no hacen nada sin secretos.
- **Revisión de seguridad**: checklist de `08_arquitectura_propuesta.md` §Seguridad aplicado al código real (service role solo en servidor, buckets privados, URLs firmadas ≤ 10 min, RLS + `force` en tablas sensibles, `security definer` con `search_path` fijo, `.env` ignorados), con los hallazgos corregidos o anotados. Incluye `supabase db lint` y `pnpm audit`.
- **Verificación visual de regresión** de las pantallas de F1 contra sus mockups aprobados, con capturas en `mockups/verify/` de este change.
- **Documentación de lanzamiento**: `docs/lanzamiento/` con el runbook de entornos y secretos, el de tiendas y el **checklist de lanzamiento** que firma una persona.

**Bloque B — necesita cuentas, credenciales o decisiones del usuario** (el agente deja todo preparado y documentado; el usuario ejecuta):
- Crear los proyectos de Supabase Cloud de staging y producción, el proyecto de Vercel y las organizaciones/proyectos de Sentry y Expo; cargar los secretos en Supabase, Vercel, EAS y GitHub *environments* (nunca en el repo).
- Cuentas de Apple Developer y Google Play Console, fichas de las tiendas y el primer build/envío de cada cliente.
- Decisión de cifrado en reposo (PA-10) y confirmación de PA-13 (baja de la suscripción del gimnasio).
- Firma del checklist de lanzamiento.

No hay cambios incompatibles (**BREAKING**: ninguno).

## Capabilities

### New Capabilities
- `despliegue-y-entornos`: entornos de staging y producción, dónde viven los secretos, pipelines de despliegue de base, funciones y web, builds de la app por cliente y el checklist de lanzamiento.
- `observabilidad-de-errores`: reporte de errores de la app y el panel sin datos personales ni de salud.

### Modified Capabilities
- `plataforma-de-desarrollo`: matriz de acceso por tabla, rol y cadena; pruebas de humo de punta a punta; el control automático suma esos dos pasos.
- `biblioteca-de-ejercicios`: limpieza periódica de fotos huérfanas.
- `consentimientos`: aviso de salud visible en Nutrición y en Legal, además del alta.

## Impact

- **Base**: migración nueva (función de fotos huérfanas, programación de pg_cron), tests pgTAP nuevos (`440_matriz_acceso`, `450_media_huerfana`). Ninguna tabla nueva.
- **Edge Functions**: `limpiar-media-huerfana` y su test.
- **App móvil**: Sentry, aviso de salud en Nutrición y Legal, `eas.json`.
- **Panel web**: Sentry, aviso de salud si aplica.
- **CI**: job `e2e` (Playwright), workflows de despliegue manuales por entorno.
- **Dependencias nuevas**: `@playwright/test`, `@sentry/react-native`, `@sentry/nextjs`.
- **Docs**: `docs/lanzamiento/`, KB (PA-10, PA-13, §Variables de entorno con `SENTRY_*`), `.env.example`.
