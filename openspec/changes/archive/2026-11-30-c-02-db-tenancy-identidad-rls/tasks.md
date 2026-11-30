# Tasks

> Rama: `change/c-02-db-tenancy-identidad-rls`. Governance **CRÍTICO**: no se empieza la tarea 1.1 sin la aprobación explícita del usuario sobre proposal, specs y design.
> TDD (regla dura 8): en cada grupo, primero el test pgTAP con los escenarios del spec (en rojo) y después la migración o RPC (en verde).

## 1. Base de los tests y seed

- [x] 1.1 Crear el helper de tests `tests.como(email)` y `tests.anonimo()` en `supabase/tests/000_helpers.sql` (cambio de identidad con `request.jwt.claims` y `set local role`), más el test "toda tabla de `public` tiene RLS activado"; verificar que `pnpm test:db` corre (el test de RLS pasa en vacío)
- [x] 1.2 Escribir `supabase/seed.sql` con usuarios ficticios `@ejemplo.test` y UUIDs fijos (Cadena Norte con sedes Centro y Norte, Cadena Sur; superadmin, jefes, dos admins en Centro, entrenador en dos sedes, socios con distintas sedes, menor, profesional, socio en dos cadenas, invitaciones); verificar que `pnpm db:reset` lo carga sin errores una vez que exista la migración del grupo 2

## 2. Esquema base (tablas, enums, perfil)

- [x] 2.1 Tests en rojo de `identidad-y-perfil`: perfil creado al registrarse, edición propia, campo reservado y perfil ajeno; verificar que fallan
- [x] 2.2 Migración `<timestamp>_tenencia_e_identidad.sql`: enums, tablas `plan`, `gimnasio`, `sede`, `perfil`, `membresia`, `membresia_sede` e `invitacion` con restricciones e índices (D8, D9); esquema `privado` y funciones auxiliares (D1); trigger de perfil (D7); RLS y GRANT por columnas de `perfil` (D6); verificar los tests de 2.1 en verde con `pnpm db:reset && pnpm test:db`
- [x] 2.3 Test de Vitest en `@app/shared` que compara los enums de `database.types.ts` con `dominio/enums.ts` (roles, sexo); regenerar tipos con `pnpm db:types` y verificar en verde

## 3. Aislamiento entre cadenas (spec `aislamiento-entre-cadenas`)

- [x] 3.1 Tests en rojo: otra cadena (socio y jefe), persona en dos cadenas, membresía de baja, alta de cadena por superadmin, autoasignación de superadmin y usuario anónimo; verificar que fallan
- [x] 3.2 Políticas RLS de `gimnasio`, `sede` y `membresia` (lectura por cadena y por rol), GRANT de columnas de `gimnasio` (D4) y RPC `admin_plataforma_crear_cadena`; verificar 3.1 en verde
- [x] 3.3 Tests y lógica de cadena suspendida: lectura permitida y escritura rechazada con `CADENA_SUSPENDIDA` (D5); verificar en verde

## 4. Roles y alcance por sede (spec `roles-y-alcance-por-sede`)

- [x] 4.1 Tests en rojo de gestión de sedes, admins de sede (incluidos dos en la misma sede), entrenadores por sede (dos sedes, sede ajena, baja de la última sede), último jefe, roles repetidos y alcance de admins y jefe; verificar que fallan
- [x] 4.2 RPCs `crear_sede`, `cerrar_sede`, `alta_admin_sede`, `baja_admin_sede`, `alta_entrenador_en_sede`, `quitar_entrenador_de_sede`, `alta_jefe_admin` y `baja_jefe_admin`, con el orden de validación y los códigos de D3; políticas de lectura de `membresia` y `membresia_sede` por alcance; verificar 4.1 en verde
- [x] 4.3 Tests y RPCs de sedes habituales (`agregar_sede_habitual`, `quitar_sede_habitual`): dos sedes elegidas, sede de otra cadena y sede cerrada; verificar en verde
- [x] 4.4 Tests y funciones `privado.es_entrenador_de`, `privado.tiene_consentimiento` (stub en `false`, documentado para C-06), `socios_visibles_entrenador()` y `personas_de_mi_alcance()`: sin consentimiento, otra sede, admin consulta su personal; verificar en verde

## 5. Invitaciones (spec `invitaciones-a-la-cadena`)

- [x] 5.1 Tests en rojo: admin de sede invita socios, admin intenta invitar admin, entrenador intenta invitar, sede ajena, invitación atada a email de un uso, tres emails con tres códigos distintos, socio consulta invitaciones y admin ve solo las de su sede; verificar que fallan
- [x] 5.2 RPC `crear_invitacion` (código de 8 caracteres sin ambigüedades, email opcional, reglas por rol de RN-AU-05) y política de lectura; verificar 5.1 en verde

## 6. Claims de sesión

- [x] 6.1 Tests del hook (token con cadenas y roles; rol revocado con token viejo sin acceso) y `custom_access_token_hook` con sus grants a `supabase_auth_admin`, habilitado en `supabase/config.toml`; verificar en verde

## 7. Revisión de seguridad y cierre

- [x] 7.1 Revisión dirigida de todas las funciones `security definer`: `search_path = ''`, sin SQL dinámico, sin ejecución para `anon` y grants mínimos (33 funciones auditadas). `privado` fuera de los esquemas expuestos de la API. `EXPLAIN` de las políticas: las consultas filtradas por cadena usan índices (se agregó `membresia_gimnasio_idx`); una consulta sin filtro evalúa la política fila por fila (documentado en el PR)
- [x] 7.2 Actualizar el README raíz con los usuarios de prueba del seed y la contraseña de desarrollo; verificar que el README coincide con `seed.sql`
- [x] 7.3 Correr `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm db:reset && pnpm test:db` y `openspec validate c-02-db-tenancy-identidad-rls --strict`; verificar todo en verde

## Workflow follow-up

- PR con `gh pr create` y revisión humana obligatoria del PR (CRÍTICO), solo cuando el usuario lo pida.
- Después del merge: archivar el change y marcar C-02 en `CHANGES.md`.
