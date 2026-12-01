# Tasks

> Governance CRÍTICO: no empezar hasta que el usuario apruebe proposal, design y specs. Visual: no empezar la sección 4 hasta que el mockup esté aprobado.

## 1. Base de datos (TDD con pgTAP)

- [x] 1.1 Escribir los tests pgTAP en rojo: creación de `perfil_cadena` al dar la primera membresía (con valores por defecto y sin copiar de otra cadena), lectura y edición del propio perfil por cadena, columnas reservadas, cadena suspendida en solo lectura, aislamiento entre cadenas de la misma persona, `estado_servicio` sin sesión (incluido slug inexistente → `baja`) y nombres por cadena en `personas_de_mi_alcance` y `socios_visibles_entrenador`; ajustar `020_perfil`, `040_entrenador` y `070_claims`
- [x] 1.2 Migración `20261201120000_app_por_cadena.sql` (D1–D4): `perfil_cadena` con datos copiados, trigger de membresía, columnas quitadas de `perfil`, RLS y permisos por columna, funciones de alcance recreadas y `estado_servicio`; verificar con `pnpm test:db` en verde
- [x] 1.3 Reescribir el seed con nombres en `perfil_cadena` y `socio.dos.cadenas` con nombres distintos por cadena; regenerar `database.types.ts` y ajustar `packages/shared`; verificar `pnpm db:reset`, `pnpm test:db` y `pnpm typecheck`

## 2. Configuración por cliente

- [x] 2.1 Pasar `app.json` a `app.config.ts` con `APP_CLIENTE` y crear `clientes/desarrollo-norte.ts` y `clientes/desarrollo-sur.ts` (D5), con esquema Zod del cliente; verificar con un test del esquema y con `expo config` para cada cliente (nombre, identificadores y `extra.cliente`)

## 3. Mockups

- [x] 3.1 Mockup de bienvenida con marca, "Todavía no sos parte de…", "Servicio finalizado", aviso de suspensión y Perfil sin "Cambiar de gimnasio", renderizado a 390 × 844 y 1440 × 900 con capturas en `mockups/previews/`; registrar la aprobación del usuario en `design.md`

## 4. App móvil (después del mockup aprobado)

- [x] 4.1 `CadenaDeLaApp` (D6) reemplaza a la cadena activa: estado del servicio con caché, membresía en la cadena del build, sedes y color; borrar `elegir-cadena`, la hoja `cambiar-gimnasio` y sus textos; verificar con tests
- [x] 4.2 Guardas y pantallas (D7): servicio finalizado, sin membresía y aviso de suspensión; bienvenida con la marca de la cadena; verificar con tests de navegación para cada escenario de `app-de-la-cadena`
- [x] 4.3 Preferencias y nombre desde `perfil_cadena` de la cadena de la app; verificar con tests y contra la base local con `socio.dos.cadenas` en las dos apps de desarrollo (nombres y preferencias independientes)

## 5. Documentación

- [x] 5.1 KB: DD-13 "Una app por cadena" (con la regla de D8), DD-05 y DD-11 marcadas como reemplazadas en lo que corresponde, PA-17 actualizada, SU-01 y `08_arquitectura_propuesta.md` (configuración por cliente); `CHANGES.md`: alta de C-51 antes de C-05 y alcance de C-05, C-07, C-08, C-25, C-37 y C-49 ajustado

## 6. Verificación

- [x] 6.1 Verificación visual contra el mockup aprobado (capturas en `mockups/verify/`, registrar `Visual verify`)
- [x] 6.2 `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-51-app-por-cadena --strict` en verde
