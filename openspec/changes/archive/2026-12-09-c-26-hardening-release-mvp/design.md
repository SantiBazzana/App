# Design

## Context

C-26 cierra la Fase 1. Estado del repo al 2026-12-09 (base `96ddf50`):

- **pgTAP**: 45 tests en `supabase/tests/`. `001_rls_en_todas_las_tablas` solo comprueba que RLS esté activo; el acceso cruzado se prueba tabla por tabla en cada change, sin una vista de conjunto. 35 tablas en `public` y 4 buckets (`ejercicios-media`, `fotos-entreno`, `exportaciones` privados y `marcas` público, de C-51).
- **E2E**: no hay. Hay integración con la base en `mobile test:integracion`, `web test:integracion` y `test:funciones`.
- **CI**: `.github/workflows/ci.yml` con dos jobs (checks y base). No hay despliegue.
- **App**: `app.config.ts` por cliente (`APP_CLIENTE`, DD-13), sin `eas.json`. Sin Sentry.
- **Aviso de salud**: `legal.avisoSalud` se muestra solo en `antes-de-empezar.tsx`.
- **Limpieza programada**: C-25 dejó el patrón `pg_cron → privado.pedir_limpieza_* → net.http_post → Edge Function` con la clave en Vault (`url_funciones`, `clave_limpieza`). Sin los secretos de Vault no hace nada.
- **Visual**: cada change visual de F1 ya pasó su verify (`Visual verify` en sus `design.md`); C-26 hace una pasada de regresión sobre el estado final.

## Goals / Non-Goals

**Goals**
- Probar de forma exhaustiva y mantenible que ninguna tabla ni bucket filtra datos entre cadenas o roles.
- Cubrir con humo e2e los cinco flujos de lanzamiento.
- Dejar staging y producción listos para crearse con un runbook, sin secretos en el repo.
- Cerrar los pendientes del MVP: fotos huérfanas, PA-10, RN-PV-06.

**Non-Goals**
- Crear las cuentas de terceros o cargar secretos (lo hace el usuario, bloque B).
- Publicar en las tiendas (el primer envío lo dispara el usuario; la salida a producción con contenido revisado es C-49).
- Tests e2e nativos en dispositivos (Maestro/Detox): quedan fuera del MVP.
- C-52 (autorización del tutor): change aparte.

## Decisions

### D1. Matriz de acceso declarativa (pgTAP)
Un test `440_matriz_acceso.test.sql` arma un escenario con dos cadenas (Norte y Sur), una sede por cadena y una persona por rol en Norte, más un socio de Sur. Para cada tabla de `public` hay una fila en una matriz `(tabla, rol, select, insert, update, delete)` con el resultado esperado frente a datos de la **otra** cadena y de **otro** socio de la misma cadena.
- Un primer chequeo compara la lista de tablas de `pg_class` contra la matriz: tabla nueva sin fila → falla ("agregá la tabla a la matriz").
- El chequeo de acceso cruzado entre cadenas es uniforme: ningún rol de Sur ve ni modifica filas de Norte en ninguna tabla (salvo catálogos globales: `alimento`, `porcion_alimento`, `ejercicio` global, `plan`, marcados en la matriz como `global`).
- Para insert/update/delete el test intenta la operación dentro de un `savepoint` y comprueba "0 filas" o error `42501`.
- Los datos de alimentación (regla dura 4) tienen filas explícitas: admin, jefe y entrenador no ven `registro_comida`, `item_registro_comida`, `meta_nutricional`, `registro_agua`, `favorito_nutricion`, `comida_guardada` de ningún socio.
- Alternativa descartada: un test por tabla escrito a mano. Ya existe para lo fino; la matriz agrega la garantía de que **nada quedó afuera**.
- Storage: `445_matriz_storage.test.sql` hace lo mismo con `storage.objects` por bucket.

### D2. E2E con Playwright sobre la web de Expo y el panel
- `e2e/` en la raíz (paquete `@app/e2e`) con `@playwright/test`. Levanta Supabase local (ya corriendo), Mailpit, la web de Expo (`expo export --platform web` servido estático para que sea determinista) y el panel en `next start`.
- Flujos: (1) superadmin crea una invitación → persona se registra, verifica el mail en Mailpit, canjea el código y acepta términos; (2) sesión de entrenamiento con `context.setOffline(true)`, cargar series, terminar, volver online y comprobar en la base que se sincronizó; (3) comida manual en el diario; (4) exportar historial (CSV interceptado) y exportar mis datos; (5) borrar la cuenta y comprobar que no puede volver a entrar a la cadena.
- La web de Expo usa `abrir-base.web.ts`, no SQLite nativo: el humo prueba el flujo; el SQLite nativo lo siguen cubriendo los tests de integración de C-15.
- Alternativa descartada: Maestro en emulador. No corre en el CI de Linux sin emulador y en Windows es frágil; queda para después del MVP.
- Job nuevo `e2e` en `ci.yml` (timeout 20 min) que sube el reporte de Playwright como artefacto si falla.

### D3. Fotos huérfanas de `ejercicios-media`
- `public.media_ejercicio_huerfana(p_gracia interval default '24 hours', p_limite int default 500) returns setof text` (`security definer`, `search_path=''`, solo `service_role`): objetos del bucket creados antes de `now() - p_gracia` cuya ruta no figura en `ejercicio.media_path` de **ningún ejercicio no borrado**. Una foto que solo usa un ejercicio borrado es huérfana.
- Edge Function `limpiar-media-huerfana`, igual que `limpiar-exportaciones`: valida `x-clave-limpieza` con `clave_limpieza_valida`, pide la lista y borra con `storage.from('ejercicios-media').remove()` en lotes de 100.
- `pg_cron` diario a las 04:00 UTC (`'0 4 * * *'`) con `privado.pedir_limpieza_media()`.
- Gracia de 24 h: cubre la foto subida y todavía no guardada (la app sube antes de guardar el ejercicio).
- TDD: pgTAP de la función (`450_media_huerfana`) primero; después el test de la función HTTP en `supabase/functions/_tests/`.

### D4. Aviso de salud (RN-PV-06)
- Se muestra además en: el paso 1 ("Tus datos") de los objetivos de Nutrición, antes de calcular metas, y en Perfil → Privacidad, debajo de la sección Documentos. Mismo componente `Aviso` y misma clave `legal.avisoSalud`.
- En el panel no aplica en F1: el panel no muestra datos de salud.
- Es visual → mockup en `mockups/` y aprobación antes de implementarlo (D9).

### D5. Sentry
- App: `@sentry/react-native` con su plugin de Expo; panel: `@sentry/nextjs`. DSN por variables públicas `EXPO_PUBLIC_SENTRY_DSN` y `NEXT_PUBLIC_SENTRY_DSN`; `SENTRY_AUTH_TOKEN` (sensible) solo en EAS y Vercel para subir sourcemaps.
- Sin DSN, Sentry no se inicializa (desarrollo, tests y CI).
- `sendDefaultPii: false`; `beforeSend` y `beforeBreadcrumb` borran cuerpos de pedidos, query strings, emails y cualquier campo de nutrición; el usuario se identifica solo con su `id`. Sin replay de sesión.
- Entorno (`environment`) = `development | staging | production`; `release` = versión de la app + cliente.
- Se agrega a §Variables de entorno de la KB y a `.env.example`.

### D6. Entornos, secretos y despliegue
- Dos proyectos de Supabase Cloud (staging y producción, región `sa-east-1` sugerida) y un proyecto de Vercel con *Preview* = staging y *Production* = producción.
- Workflow `deploy.yml` manual (`workflow_dispatch`) con input `entorno`, usando GitHub *environments* `staging` y `production` (producción con aprobación requerida): `supabase db push`, `supabase functions deploy`, carga de secretos de funciones desde secrets del environment, y despliegue de la web con `vercel deploy --prebuilt`. Sin secretos, el job falla en el primer paso con un mensaje claro.
- Los secretos de Vault (`url_funciones`, `clave_limpieza`) se cargan una vez por entorno con el runbook (SQL en el editor de Supabase, no en migraciones).
- `eas.json`: perfiles `development` (dev client), `preview` (staging, distribución interna) y `production` (tiendas), con `APP_CLIENTE` por perfil/variable y `EXPO_PUBLIC_*` desde las variables de entorno de EAS por entorno.

### D7. Cifrado en reposo (PA-10)
Recomendación: alcanza con el cifrado de disco AES-256 de Supabase para el MVP, porque los datos de salud ya están protegidos por RLS, consentimiento separado, buckets privados y URLs firmadas; el cifrado por columna rompería búsquedas y agregados y movería la clave al servidor sin ganar contra el riesgo real (acceso indebido por la API). Se documenta y se revisa con legal antes de C-49. **Decide el usuario** (decisor según la KB: legal + técnico).

### D8. Revisión de seguridad
Checklist ejecutable en `docs/lanzamiento/revision-seguridad.md`, con evidencia por ítem: grep de `SERVICE_ROLE` fuera de servidor, `supabase db lint`, funciones `security definer` sin `search_path`, buckets públicos, duración de URLs firmadas, `force row level security` en tablas sensibles, `pnpm audit --prod`, headers de seguridad del panel. Lo que se pueda testear queda como test (por ejemplo, un pgTAP que no exista `security definer` sin `search_path` fijo).

### D9. Mockups y verificación visual
- Política `system-and-mockups`, design system rev. 1.
- Mockup nuevo solo para el aviso de salud (Nutrición y Legal).
- Regresión visual: recorrer las pantallas de F1 a 390 × 844 y 1440 × 900 contra sus mockups aprobados, capturas en `mockups/verify/` y diferencias por prioridad.

### D10. Partición del change
Un solo change con dos bloques: el A se implementa y verifica acá; el B queda como tareas del usuario con runbook. Se archiva cuando el bloque A está completo y verde y el checklist de lanzamiento está **preparado**; las tareas del bloque B que dependan de cuentas quedan registradas en el checklist (que firma el usuario) y en C-49 si no se hacen antes.

## Risks / Trade-offs

- **La matriz puede ser grande y frágil** → se escribe en una tabla temporal con filas compactas y los mensajes del test nombran tabla, rol y operación.
- **E2E lentos o inestables en CI** → build estático de la web, un solo worker, reintento 1 en CI, traces solo al fallar.
- **Sentry filtra datos sensibles** → lista blanca en `beforeSend`, test unitario del filtro.
- **Borrar una foto en uso** → la consulta considera todos los ejercicios no borrados (incluye copias por duplicado) y la gracia de 24 h; test pgTAP de cada caso.
- **Supabase local compartido entre worktrees** → antes de `db reset`, revisar que no haya otro worktree con migraciones sin mergear.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-09 (política `system-and-mockups`; el aviso de salud se suma a Nutrición y a Legal)
- Mockups: `openspec/changes/c-26-hardening-release-mvp/mockups/` (pantallas 1 y 2)
- Approval: approved (2026-12-09, by user)
- Preview: rendered (2026-12-09, `mockups/previews/aviso-390.png` y `aviso-1440.png`)
- Visual verify: passed (2026-12-09; `mockups/verify/aviso-*.jpg`, y regresión de F1 en `mockups/verify/README.md`)

## Respuestas del usuario (2026-12-09)

- **Propuesta aprobada** (bloque A).
- **PA-13**: confirmada SU-05 (registrado en la KB).
- **Tiendas**: el primer cliente será Level Gym, pero todavía no hay cuentas (Apple, Google, Supabase Cloud, Vercel, Sentry). El usuario quiere terminar el producto y presentárselo. Por eso: no se crea todavía el cliente `level-gym` (necesita sus datos y su marca reales) y todo el bloque B pasa a C-49 con los runbooks de `docs/lanzamiento/` (D10).
- **Sentry**: se instala apagado sin DSN (D5).

## Open Questions

1. PA-10: ¿aceptás la recomendación D7 (cifrado de disco de Supabase, sin cifrado por columna en el MVP, revisión legal antes de C-49)? Explicada al usuario el 2026-12-09; pendiente de respuesta.
2. Región de Supabase Cloud (`sa-east-1` sugerida): se decide en C-49 al crear los proyectos.
