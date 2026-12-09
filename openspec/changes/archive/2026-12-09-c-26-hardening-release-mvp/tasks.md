# Tasks

> Bloque A: repo (agente, TDD). Bloque B: necesita cuentas, credenciales o decisiones del usuario — marcadas con **[usuario]**.
> Governance ALTO: nada de esto se empieza hasta que el usuario apruebe la propuesta.

## 1. Matriz de acceso (pgTAP)

- [x] 1.1 Escribir `supabase/tests/440_matriz_acceso.test.sql`: escenario de dos cadenas con un usuario por rol, matriz `(tabla, rol, select, insert, update, delete)` y chequeo de que toda tabla de `public` está en la matriz (rojo primero con una tabla sin declarar)
- [x] 1.2 Completar la matriz para las 35 tablas: acceso cruzado entre cadenas, otro socio de la misma cadena, personal sin datos de alimentación, catálogos globales de solo lectura
- [x] 1.3 Escribir `supabase/tests/445_matriz_storage.test.sql` para los 4 buckets (`ejercicios-media`, `fotos-entreno`, `exportaciones`, `marcas`)
- [x] 1.4 Corregir con migración cualquier hueco que encuentre la matriz (y anotarlo en la revisión de seguridad)
  - Nota: la matriz no encontró huecos; no hizo falta migración. El acceso del superadmin a perfiles queda como hallazgo para decidir (revisión de seguridad §13).

## 2. Fotos huérfanas de `ejercicios-media`

- [x] 2.1 pgTAP `450_media_huerfana.test.sql` (rojo): huérfana vieja, recién subida, de ejercicio borrado, compartida por una copia, permisos de la función
- [x] 2.2 Migración: `public.media_ejercicio_huerfana`, `privado.pedir_limpieza_media` y `cron.schedule('limpiar-media-huerfana', '0 4 * * *', …)`
- [x] 2.3 Test de la Edge Function en `supabase/functions/_tests/` (clave inválida → 401 sin borrar; clave válida → borra solo las huérfanas)
- [x] 2.4 Edge Function `limpiar-media-huerfana` (`verify_jwt = false` en `config.toml`) y regenerar `database.types.ts`

## 3. Aviso de salud (RN-PV-06) — visual

- [x] 3.1 Mockup en `mockups/` (objetivos de Nutrición y Perfil → Privacidad) con el design system rev. 1, capturas a 390 × 844 y 1440 × 900 en `mockups/previews/`
- [x] 3.2 **[usuario]** Aprobar el mockup (no se implementa antes)
  - Nota: aprobado por el usuario el 2026-12-09.
- [x] 3.3 Tests de pantalla (rojo) y aviso en objetivos de Nutrición y en Privacidad, con la clave `legal.avisoSalud`

## 4. Observabilidad (Sentry)

- [x] 4.1 Test unitario del filtro de privacidad (`beforeSend` / `beforeBreadcrumb`) en `packages/shared` o en cada app
- [x] 4.2 `@sentry/react-native` en la app (plugin de Expo, inicialización solo con DSN, `environment`, `release`, cadena)
- [x] 4.3 `@sentry/nextjs` en el panel (inicialización solo con DSN, mismo filtro)
- [x] 4.4 Variables `EXPO_PUBLIC_SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT_*` en `.env.example` y en la KB §Variables de entorno
  - Nota: la KB está actualizada. `.env.example` no se pudo editar desde el agente (permiso de lectura denegado): las líneas están en `docs/lanzamiento/entornos.md` para que las agregue el usuario.
- [ ] 4.5 **[usuario]** Crear la organización y los proyectos de Sentry y cargar DSN y token en EAS y Vercel

## 5. Pruebas de humo de punta a punta

- [x] 5.1 Paquete `e2e/` con Playwright, config para Supabase local, Mailpit, web de Expo exportada y panel
  - Nota: la invitación la crea el superadmin por RPC (`crear_invitacion`), no por la pantalla del panel; el panel ya tiene sus tests de integración (C-08). La web de la app se exporta en un solo paquete (`asyncRoutes.web = false`) para que la sesión sin conexión no dependa de bajar pantallas.
- [x] 5.2 Flujo alta por invitación (superadmin → registro → mail → canje → términos)
- [x] 5.3 Flujo sesión sin conexión (`setOffline`) que sincroniza al volver
  - Nota: encontró un bug real: las consultas de la base local se pausaban sin red (TanStack Query, `networkMode`). Arreglado con test en `src/estado/offline.test.tsx`.
- [x] 5.4 Flujo comida manual en el diario
- [x] 5.5 Flujos exportar historial (CSV) y exportar mis datos
  - Nota: "exportar mis datos" va dentro del flujo de alta y borrado, con el usuario nuevo: la exportación admite un pedido cada 5 minutos por persona.
- [x] 5.6 Flujo borrar la cuenta
- [x] 5.7 Job `e2e` en `ci.yml` con reporte como artefacto si falla

## 6. Builds y despliegue

- [x] 6.1 `apps/mobile/eas.json` con perfiles `development`, `preview` (staging) y `production` y `APP_CLIENTE` por build
- [x] 6.2 `.github/workflows/deploy.yml` (`workflow_dispatch`, environments `staging` y `production`): validar secretos, `supabase db push`, `functions deploy`, secretos de funciones, `vercel deploy --prebuilt`
- [x] 6.3 `docs/lanzamiento/entornos.md`: runbook para crear los proyectos, cargar secretos (Supabase, Vercel, EAS, GitHub) y los secretos de Vault (`url_funciones`, `clave_limpieza`)
- [x] 6.4 `docs/lanzamiento/tiendas.md`: runbook de EAS Build/Submit, fichas, permisos declarados y política de privacidad por cliente
- [ ] 6.5 **[usuario]** Crear Supabase Cloud staging y producción, proyecto de Vercel y environments de GitHub con sus secretos
- [ ] 6.6 **[usuario]** Cuentas de Apple Developer y Google Play; elegir los clientes del lanzamiento
- [ ] 6.7 **[usuario]** Primer despliegue a staging y build `preview` de un cliente (se puede hacer en C-49 si no hay cuentas todavía)

## 7. Revisión de seguridad y decisiones

- [x] 7.1 pgTAP `455_seguridad_funciones.test.sql`: ninguna función `security definer` de `public`/`privado` sin `search_path` fijo; ningún bucket público salvo `marcas`
- [x] 7.2 `docs/lanzamiento/revision-seguridad.md` con evidencia por ítem (§Seguridad de la KB, `supabase db lint`, `pnpm audit --prod`, grep de service role, URLs firmadas, headers del panel) y corrección de hallazgos
- [x] 7.3 **[usuario]** Decidir PA-10 (cifrado en reposo) y confirmar PA-13 (SU-05); actualizar `10_preguntas_abiertas.md` y `09_decisiones_y_supuestos.md`
  - Nota: PA-13 confirmada (SU-05). PA-10 queda abierta con la recomendación de la revisión de seguridad §14; pasa a C-49.

## 8. Verificación y cierre

- [x] 8.1 Regresión visual de las pantallas de F1 contra sus mockups (390 × 844 y 1440 × 900), capturas en `mockups/verify/` y diferencias por prioridad
- [x] 8.2 `docs/lanzamiento/checklist.md` con todos los ítems y su estado, listo para firmar
- [x] 8.3 `pnpm.cmd turbo run lint typecheck test`, `pnpm test:db`, `test:funciones` y e2e en verde
- [ ] 8.4 **[usuario]** Firmar el checklist de lanzamiento
- [x] 8.5 Archivar el change, marcar `[x]` C-26 en `CHANGES.md` y tildar los criterios de la KB que correspondan

## Pasan a C-49

Las tareas **[usuario]** sin tildar (4.5, 6.5, 6.6, 6.7 y 8.4) necesitan cuentas o la firma del checklist. Se archivan con C-26 y quedan anotadas en la entrada de C-49 de `CHANGES.md`, junto con PA-10, la lectura de perfiles del superadmin, el override de `cross-spawn`, la `Content-Security-Policy` del panel y las líneas de `.env.example`.
