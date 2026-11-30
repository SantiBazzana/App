# Design

## Context

- La base local existe desde C-01 sin tablas propias. Supabase CLI 3.3, Postgres 17, pgTAP con un test de humo y CI que corre `test:db` y verifica los tipos generados.
- Modelo y reglas acordadas el 2026-11-30 (motivación en `proposal.md`):
  - `knowledge-base/04_modelo_de_datos.md` §Tenancy e identidad;
  - `03_actores_y_roles.md` §Alcance de cada rol;
  - RN-TE-01 a RN-TE-09;
  - DD-10, DD-11 y DD-12.
- Reglas duras: 1 (RLS + pgTAP), 2 (service role solo en servidor), 3 (solo migraciones), 8 (TDD contra base real) y 11 (seed ficticio).
- Governance **CRÍTICO**: este documento se aprueba antes de escribir la migración. **Aprobado por el usuario el 2026-11-30**, incluido que el staff vea solo nombre y apellido de las personas de su alcance (D6).

## Goals / Non-Goals

**Goals:**
- Que ninguna fila de una cadena sea alcanzable desde otra, y que el alcance por sede funcione para administradores y entrenadores, demostrado con pgTAP.
- Que las operaciones sensibles (altas y bajas de staff, sedes, sedes habituales) pasen por un solo camino auditable: RPCs con validaciones explícitas y códigos de error.
- Dejar los cimientos para que C-05 (login), C-06 (consentimientos), C-07 (canje de invitaciones) y C-08 (pantalla mínima de superadmin) solo agreguen piezas.

**Non-Goals:**
- Canje de invitaciones y alta de socios por código: C-07.
- Tabla de consentimientos: C-06. Acá solo queda la función `tiene_consentimiento`, que devuelve `false`.
- Pantallas: C-05 y C-08. Login social: C-05.
- `ingreso_sede` y la integración con control de acceso: C-50.
- Auditoría detallada de cambios de staff: se evalúa en C-38. Acá alcanza con las fechas de alta y baja y quién la hizo.

## UI Mockups

- Design system revision: 1
- Decision: no (no UI) — 2026-11-30. Es un change de base de datos, sin pantallas.

## Decisions

### D1 — Tablas en `public`, lógica de permisos en el esquema `privado`
- Las tablas viven en `public`, expuesto por la API de datos de Supabase y siempre protegido con RLS.
- Las funciones auxiliares de permisos viven en `privado`, que **no** se expone en la API: `es_superadmin()`, `es_miembro(gimnasio, roles[])`, `alcanza_sede(sede, roles[])`, `gimnasio_activo(gimnasio)`, `es_entrenador_de(socio, gimnasio)` y `tiene_consentimiento(usuario, tipo)`.
- Son `security definer`, `stable`, con `set search_path = ''` y nombres totalmente calificados. Así no caen en la recursión de RLS sobre `membresia` y no se pueden secuestrar cambiando el `search_path`.
- *Alternativa*: subconsultas directas en cada política. Es más propenso a errores y provoca recursión infinita cuando la política de `membresia` consulta `membresia`.

### D2 — La autorización se decide en la base, nunca con los claims del JWT
El hook `custom_access_token_hook` agrega `cadenas: [{id, roles[]}]` al token, solo para la interfaz. Las políticas consultan `membresia` en cada pedido.
- *Por qué*: un token vive hasta una hora. Si las políticas leyeran el token, un entrenador dado de baja seguiría viendo socios hasta renovar la sesión (spec "Rol revocado con token viejo").
- *Costo*: una consulta indexada más por política. Se mitiga con `(select auth.uid())`, que Postgres evalúa una vez por consulta, y con índices parciales sobre membresías activas.

### D3 — Escrituras de membresías y sedes por RPC, no por la API de tablas
- Para `membresia`, `membresia_sede` e `invitacion`, el rol `authenticated` tiene **SELECT** (filtrado por RLS) y no tiene INSERT, UPDATE ni DELETE.
- Las altas y bajas se hacen con RPCs `security definer` en `public` (expuestas a la API): `crear_sede`, `alta_admin_sede`, `alta_entrenador_en_sede`, `quitar_entrenador_de_sede`, `baja_admin_sede`, `agregar_sede_habitual`, `quitar_sede_habitual`, `crear_invitacion`, más `alta_jefe_admin` y `baja_jefe_admin` (solo superadmin).
- Cada RPC valida en este orden y corta en el primer error, con códigos estables que la interfaz traduce al español:
  1. sesión iniciada;
  2. cadena activa (`CADENA_SUSPENDIDA`);
  3. permiso del que llama (`SIN_PERMISO`);
  4. pertenencia de la sede a la cadena (`SEDE_DE_OTRA_CADENA`);
  5. estado de la sede (`SEDE_CERRADA`);
  6. invariantes (`MEMBRESIA_EXISTENTE`, `ULTIMO_JEFE_ADMIN`).
- *Alternativa*: políticas de INSERT y UPDATE con `WITH CHECK`. Para reglas como "un admin de sede solo crea entrenadores en sus sedes" o "nunca sin jefe", las políticas son difíciles de leer, de testear y de traducir a mensajes claros.

### D4 — `gimnasio` y `sede` editables por RLS, con columnas acotadas
- **`gimnasio`**: UPDATE para `jefe_admin` y superadmin, con un `GRANT UPDATE (columnas)` que limita las columnas: `nombre_app`, `logo_path`, `color_acento` y `zona_horaria`.
- **Solo superadmin**: `estado`, `plan_id`, `modulo_qr_maquinas` y `limite_ia_diario`, por RPC `admin_plataforma_*` o service role (C-08).
- **`sede`**: UPDATE de `nombre`, `direccion` y `zona_horaria` para `jefe_admin` y para `admin_sede` de esa sede. Crear y cerrar sedes va por RPC (D3).

### D5 — Cadena suspendida
- `privado.gimnasio_activo(id)` aparece en el `WITH CHECK` y en el `USING` de todas las políticas de escritura, y como primer chequeo de todas las RPC de miembros (`CADENA_SUSPENDIDA`).
- Las políticas de lectura no lo miran, porque la cadena suspendida queda en solo lectura (SU-05).
- El superadministrador no está alcanzado, para poder reactivarla.

### D6 — Perfil: fila propia por RLS y personas del alcance por función
- RLS de `perfil`: SELECT y UPDATE solo con `id = (select auth.uid())` (más superadmin).
- `GRANT UPDATE` limitado a `nombre`, `apellido`, `fecha_nacimiento`, `sexo`, `altura_cm`, `unidad_peso`, `tema` y `tamano_texto`. Quedan afuera `es_superadmin` y `tutor_autorizado_en`.
- El staff obtiene nombre y apellido de su alcance con `personas_de_mi_alcance(gimnasio_id)` (`security definer`), que devuelve `usuario_id`, `nombre`, `apellido`, `roles[]` y `sedes[]`. Nunca toca datos de salud ni preferencias.
- *Alternativa*: una vista con `security_invoker`. Obligaría a abrir SELECT sobre `perfil` con columnas filtradas, que es un error fácil de cometer.

### D7 — Perfil automático al registrarse
- Trigger `after insert on auth.users` que ejecuta `privado.crear_perfil()` (`security definer`).
- Toma `nombre` y `apellido` de `raw_user_meta_data` si vienen, por ejemplo de Google o Apple en C-05. Nunca toma `es_superadmin` de los metadatos.

### D8 — Tipos de Postgres y restricciones
- Enums `rol_membresia`, `estado_membresia`, `estado_gimnasio`, `estado_sede`, `origen_sede` y `sexo`, con los mismos ids que `@app/shared`. Un test de Vitest compara los enums generados con los de `dominio/enums.ts`.
- Restricciones:
  - `unique (usuario_id, gimnasio_id, rol)`;
  - en `membresia_sede`, un trigger verifica que la sede sea de la misma cadena que la membresía y que el rol admita sedes (no `jefe_admin` ni `profesional`);
  - `codigo` de invitación único: 8 caracteres de un alfabeto sin ambigüedades (sin 0/O ni 1/I).

### D9 — Índices pensados para las políticas
- `membresia (usuario_id, gimnasio_id, rol) where estado = 'activa'`;
- `membresia (gimnasio_id) where estado = 'activa'`;
- `membresia_sede (sede_id) where baja_en is null`;
- `sede (gimnasio_id)`;
- `invitacion (gimnasio_id, sede_id)`.

Las políticas comparan con columnas indexadas y no llaman a funciones sobre cada fila.

### D10 — Tests pgTAP
- Archivos en `supabase/tests/`, ordenados por número: `010_aislamiento`, `020_perfil`, `030_roles_sedes`, `040_entrenador`, `050_invitaciones`, `060_suspension` y `070_claims`.
- Cada archivo usa los usuarios del seed y cambia de identidad con un helper `tests.como(email)`, que setea `request.jwt.claims` y `set local role authenticated`. Todo corre dentro de una transacción con `rollback`.
- Cada escenario del spec es al menos un test. Los casos de "consentimiento dado" de `es_entrenador_de` se agregan en C-06, porque hoy no hay consentimientos.

### D11 — Seed reproducible
- `supabase/seed.sql` crea los usuarios de prueba en `auth.users` con emails `@ejemplo.test` y una contraseña de desarrollo documentada en el README (no es real, regla 11).
- Después crea cadenas, sedes, membresías e invitaciones con UUIDs fijos, para que los tests puedan referenciarlos.

## Risks / Trade-offs

- **[Una política mal escrita filtra datos]** → Prueba de acceso cruzado obligatoria por tabla y por rol (D10). Un test recorre `pg_tables` y falla si alguna tabla de `public` no tiene RLS activado.
- **[Funciones `security definer` mal escritas]** → `search_path = ''`, sin SQL dinámico, `revoke execute ... from public` y `grant` solo a `authenticated`; las de `privado`, sin grant a `anon`. Code review específico sobre estas funciones.
- **[El hook de claims falla y nadie puede iniciar sesión]** → El hook es simple y tiene su test (`070_claims`). Si falla, devuelve los claims sin agregados en lugar de error.
- **[Superadmin con acceso total]** → Es intencional. Se mitiga con MFA obligatorio para superadmin (C-08) y porque nunca se puede autoasignar.
- **[Rendimiento de RLS con muchas sedes]** → Índices de D9; se revisa con `EXPLAIN` sobre el seed en la verificación.

## Migration Plan

- Una migración nueva: `supabase/migrations/<timestamp>_tenencia_e_identidad.sql`. Sin datos previos, no hay migración de datos.
- Local: `pnpm db:reset`, `pnpm test:db` y `pnpm db:types`.
- Rollback: no hay producción todavía; se revierte borrando la rama. Desde que exista producción, cada cambio de esquema llega como migración nueva, nunca editando esta.

## Open Questions

(Ninguna. PA-20 quedó resuelta el 2026-11-30 (RN-AU-05). Las invitaciones individuales por email ya están soportadas por la columna `email` y `usos_max = 1`.)
