# CHANGES — Secuencia de Implementación

> Índice canónico de todos los changes del proyecto **App multi-gimnasio de entrenamiento y nutrición** (nombre de plataforma pendiente, PA-17).
> Cada change es atómico: un agente puede implementarlo en una sesión (~4-6 horas).
> **Leer este archivo antes de invocar la skill de propuesta instalada.**

Convenciones que aplican a todo el documento:

- **Governance**: `BAJO` (autonomía plena si pasan los tests), `MEDIO` (implementar con checkpoints), `ALTO` (proponer y esperar revisión antes de escribir), `CRITICO` (auth, RLS/tenencia, consentimientos/privacidad, facturación: solo análisis hasta tener aprobación humana explícita).
- **Visual**: los changes marcados con `Visual: SI` requieren un **mockup aprobado antes de `apply`** (política del proyecto `system-and-mockups`, design system rev. 1 aprobado en `design-system/`). Flujo: explore → propose → design system (ya aprobado) → design (mockup) → apply → verify → archive.
- **Resoluciones de `10_preguntas_abiertas.md` aplicadas**: IN-01 (enlace compartido siempre solo lectura; el profesional invitado edita metas solo con `puede_editar_metas`), IN-02 (consentimiento global `compartir_entrenador` + `visible_entrenador` por entrenamiento), IN-03 (pantalla web mínima de superadmin para gimnasios e invitaciones en Fase 1, C-08), IN-04 (consentimientos, términos, privacidad, exportar y borrar cuenta en Fase 1, C-06 y C-25), IN-05 (en Fase 1 el socio ve rutinas asignadas cargadas por seed; la asignación desde el panel llega en Fase 3, C-39), IN-06 (cuatro pestañas: Inicio, Entrenamiento, Nutrición, Perfil).
- **Supuestos de trabajo** hasta que se resuelvan las preguntas abiertas: SU-01 (un usuario puede tener varias membresías; desde C-51 cada cadena tiene su propia app y sus propios datos, DD-13), SU-02 (no hay B2C), PA-06 resuelto como "nutrición solo online en F1" (offline solo para entrenamientos), PA-15 propuesto como "al borrar la cuenta quedan solo agregados anónimos".

---

## Cómo usar este documento

1. **Identificá el change** que sigue: el primero con `[ ]` cuyas dependencias estén todas en `[x]` (ver el árbol y los GATES).
2. **Leé la KB** de la sección "Leer antes" del change, más este documento. No arranques sin leer `knowledge-base/` correspondiente.
3. **Corré `openspec status`** para confirmar el estado real y después invocá la skill de propuesta instalada en el cliente activo con el nombre del change (`C-NN` + kebab-case). Si el change es `Visual: SI`, generá y obtené la aprobación del mockup antes de `apply`. Respetá el nivel de governance (ALTO y CRITICO: no escribir código sin revisión humana).
4. **Implementá, verificá y archivá** el change (`apply` → `verify` → `archive`). En `verify` de changes visuales se compara contra el mockup aprobado.
5. **Marcá el checkbox** del Estado (`[ ]` → `[x]`) en este archivo y revisá qué GATE se destrabó.

---

## Árbol de dependencias

```
C-01 foundation-monorepo
 ├── C-02 db-tenancy-identidad-rls
 │    ├── C-09 db-ejercicios-maquinas-rls
 │    │    ├── C-10 seed-biblioteca-ejercicios
 │    │    ├── C-12 db-rutinas-plantillas-asignacion
 │    │    │    └── C-14 db-entrenamiento-sync-rpc   (+ C-03)
 │    │    │         ├── C-15 mobile-offline-sqlite-outbox  (+ C-04)
 │    │    │         │    └── C-16 mobile-sesion-en-vivo    (+ C-13)
 │    │    │         │         └── C-17 sesion-resumen-records
 │    │    │         │              └── C-18 mobile-progreso-estadisticas
 │    │    │         │                   └── C-34 medidas-fotos-progreso [F2]
 │    │    │         ├── C-19 exportar-historial-csv
 │    │    │         └── C-47 apple-salud-health-connect [F4]  (descartado)
 │    └── C-51 app-por-cadena   (+ C-04)
 ├── C-03 shared-domain-package
 │    └── C-04 mobile-shell-theming-i18n
 │         ├── C-51 app-por-cadena   (+ C-02)
 │         ├── C-05 auth-email-google-apple   (+ C-51)
 │         │    ├── C-06 consentimientos-privacidad-legal
 │         │    │    ├── C-52 autorizacion-tutor
 │         │    │    ├── C-20 db-nutricion-alimentos-rls   (+ C-02)
 │         │    │    │    ├── C-21 import-alimentos-argenfoods-usda
 │         │    │    │    ├── C-22 mobile-nutricion-objetivos-metas
 │         │    │    │    │    └── C-23 mobile-nutricion-diario-registro   (+ C-21)
 │         │    │    │    │         ├── C-24 alimentos-recetas-personalizados
 │         │    │    │    │         ├── C-53 nutricion-favoritos-copias-historial
 │         │    │    │    │         ├── C-45 codigo-barras-open-food-facts [F4]
 │         │    │    │    │         ├── C-30 galeria-mis-comidas [F2]   (+ C-27)
 │         │    │    │    │         └── C-29 mobile-foto-plato-ia [F2]  (+ C-28)
 │         │    │    │    ├── C-27 db-ia-analisis-fotos-bucket [F2]   (+ C-21)
 │         │    │    │    │    └── C-28 edge-analizar-foto-ia
 │         │    │    │    ├── C-31 compartir-enlace-solo-lectura [F2]  (+ C-06)
 │         │    │    │    │    ├── C-32 informe-pdf-nutricion-entrenamiento
 │         │    │    │    │    └── C-33 invitar-profesional-externo
 │         │    │    │    └── C-25 exportar-datos-borrar-cuenta   (+ C-06, C-14)
 │         │    ├── C-07 invitaciones-canje-alta
 │         │    │    ├── C-08 superadmin-minimo-gimnasios-invitaciones
 │         │    │    └── C-36 panel-socios-entrenadores-invitaciones  (+ C-35)
 │         │    ├── C-11 mobile-biblioteca-ejercicios    (+ C-09)
 │         │    │    ├── C-13 mobile-rutinas             (+ C-12)
 │         │    │    └── C-38 panel-biblioteca-maquinas-qr  (+ C-35)
 │         │    └── C-35 web-panel-shell-roles [F3]       (+ C-02)
 │         │         ├── C-36 panel-socios-entrenadores-invitaciones
 │         │         │    ├── C-39 panel-plantillas-asignacion-rutinas  (+ C-12)
 │         │         │    └── C-40 entrenador-vista-comentarios  (+ C-06, C-14)
 │         │         ├── C-37 panel-marca-blanca            (+ C-04)
 │         │         ├── C-41 desafios-ranking-logros       (+ C-14)
 │         │         │    └── C-46 funciones-sociales [F4]
 │         │         ├── C-42 metricas-socios-en-riesgo     (+ C-14)
 │         │         │    └── C-43 push-avisos-recordatorios-resumen  (+ C-36, C-20)
 │         │         └── C-44 superadmin-plataforma-ui      (+ C-09, C-20)
 │         │              └── C-48 facturacion-suscripciones-gimnasios [F4]  (postergado, después de C-49)
 └── C-26 hardening-release-mvp   (cierra Fase 1: C-08, C-10, C-18, C-19, C-24, C-25)
      └── C-49 go-live-produccion  (cierra Fase 4: C-26 + todo lo anterior)
```

### Paralelismo por fase

```
GATE 0: (inicio)
  → C-01 foundation-monorepo                          [Agente A]

GATE 1: C-01 ✓
  → C-02 db-tenancy-identidad-rls                     [Agente A]
  → C-03 shared-domain-package                        [Agente B]

GATE 2: C-02 ✓ + C-03 ✓
  → C-04 mobile-shell-theming-i18n                    [Agente C]
  → C-09 db-ejercicios-maquinas-rls                   [Agente A]

GATE 3: C-04 ✓ (y C-02 ✓)
  → C-51 app-por-cadena                               [Agente A + C]

GATE 3b: C-51 ✓
  → C-05 auth-email-google-apple                      [Agente B]

GATE 4: C-09 ✓                                         ← FORK
  → C-12 db-rutinas-plantillas-asignacion             [Agente A]
  → C-10 seed-biblioteca-ejercicios                   [Agente B — cuando quede libre]

GATE 5: C-05 ✓                                         ← FORK (segundo)
  → C-06 consentimientos-privacidad-legal             [Agente B]
  → C-07 invitaciones-canje-alta                      [Agente B — después de C-06]
  → C-11 mobile-biblioteca-ejercicios                 [Agente C — si C-09 ✓]
  → C-35 web-panel-shell-roles                        [Agente C — F3, solo si hay capacidad]

GATE 6: C-12 ✓
  → C-14 db-entrenamiento-sync-rpc                    [Agente A]
  → C-13 mobile-rutinas                               [Agente C — si C-11 ✓]

GATE 7: C-14 ✓
  → C-15 mobile-offline-sqlite-outbox                 [Agente A]
  → C-19 exportar-historial-csv                       [Agente A/B]
  → C-25 exportar-datos-borrar-cuenta                 [Agente A — si C-06 ✓ y C-20 ✓]

GATE 8: C-06 ✓                                         ← FORK (nutrición)
  → C-20 db-nutricion-alimentos-rls                   [Agente A]
  → C-08 superadmin-minimo-gimnasios-invitaciones     [Agente B — si C-07 ✓]

GATE 9: C-20 ✓
  → C-21 import-alimentos-argenfoods-usda             [Agente B]
  → C-22 mobile-nutricion-objetivos-metas             [Agente C — si C-06 ✓]
  → C-27 db-ia-analisis-fotos-bucket                  [Agente A — F2]
  → C-31 compartir-enlace-solo-lectura                [Agente B — F2]

GATE 10: C-13 ✓ + C-15 ✓
  → C-16 mobile-sesion-en-vivo                        [Agente C]

GATE 11: C-16 ✓ → C-17 → C-18                          [Agente C]
         C-22 ✓ + C-21 ✓ → C-23 → C-24                 [Agente C]

GATE 12 (RELEASE F1): C-08, C-10, C-18, C-19, C-24, C-25 ✓
  → C-26 hardening-release-mvp                        [Agente A]

GATE 13 (Fase 2 y Fase 3, ← FORK grande): C-26 ✓ (recomendado; técnicamente cada rama se destraba por sus dependencias)
  → Rama F2 nutrición/IA:   C-27 → C-28 → C-29 / C-30     [Agente A / C]
  → Rama F2 compartir:      C-31 → C-32 / C-33              [Agente B]
  → Rama F2 cuerpo:         C-34                            [Agente C]
  → Rama F3 panel:          C-35 → C-36/C-37/C-38/C-41/C-42/C-44 → C-39/C-40/C-43  [Agente B / C]

GATE 14 (Fase 4): C-23 ✓ → C-45;  C-41 ✓ → C-46
GATE 15 (Cierre): dependencias de C-49 ✓ → C-49 go-live-produccion  (no lo frenan C-47, descartado, ni C-48 y C-50)
Después del lanzamiento: C-48 (postergado)
```

### Camino crítico (12 changes — mínimo irreducible)

```
C-01 → C-03 → C-04 → C-51 → C-05 → C-11 → C-13 → C-16 → C-17 → C-18 → C-26 → C-49
```

Co-crítico (misma longitud, rama de nutrición): `C-01 → C-03 → C-04 → C-51 → C-05 → C-06 → C-20 → C-22 → C-23 → C-24 → C-26`\*. También es crítico, aunque no figura en la cadena lineal, que C-02 (tenencia/RLS) y C-14 (sync) estén listos antes de C-15 y C-25. Todo lo que es CRITICO (C-02, C-51, C-05, C-06, C-07, C-20, C-25, C-27, C-31, C-33, C-40, C-48) necesita aprobación humana antes de escribir código: planificá esas revisiones con anticipación porque son el verdadero cuello de botella.

### Plan óptimo con 3 agentes

- **Agente A**: backend core (base de datos, RLS, RPC, migraciones, Edge Functions críticas).
- **Agente B**: backend auxiliar (auth, datos/importadores, web de superadmin/compartir, jobs).
- **Agente C**: frontend (app móvil Expo y panel web Next.js). Cuando C está saturado, A o B toman changes de UI.

| Paso | Agente A (Backend Core) | Agente B (Backend Aux / Web) | Agente C (Frontend) |
|------|-------------------------|------------------------------|---------------------|
| 1 | C-01 | — | — |
| 2 | C-02 | C-03 | — |
| 3 | C-09 | — | C-04 |
| 4 | C-12 | C-05 | — |
| 5 | C-14 | C-06 | C-11 |
| 6 | C-15 | C-07 | C-13 |
| 7 | C-20 | C-08 | C-16 |
| 8 | C-25 | C-21 | C-17 |
| 9 | C-19 | C-10 | C-22 |
| 10 | C-18 | — | C-23 |
| 11 | — | — | C-24 |
| 12 | C-26 (release Fase 1 / MVP) | — | — |
| 13 | C-27 | C-31 | C-35 |
| 14 | C-28 | C-32 | C-30 |
| 15 | C-33 | C-36 | C-29 |
| 16 | C-42 | C-40 | C-34 |
| 17 | C-43 | C-41 | C-37 |
| 18 | C-44 | C-39 | C-38 |
| 19 | — | — | C-46 |
| 20 | — | — | C-45 |
| 21 | C-49 (go-live) | — | — |

Notas del plan: los pasos 10 a 12 tienen agentes libres porque la Fase 1 termina con una cola de UI y de revisiones; ese tiempo conviene usarlo para adelantar los mockups de Fase 2 y Fase 3 (los mockups no tienen dependencias de código, solo del design system aprobado) y para las revisiones humanas de los changes CRITICO siguientes.

---

## FASE 1 — Fundaciones, tenencia, identidad y consentimientos (MVP, parte 1)

> C-02 y C-03 son paralelos. Los changes de UI (C-04 en adelante) requieren mockup aprobado antes de `apply`.

### [C-01] `foundation-monorepo`
- **Estado**: `[x]` hecho (2026-11-24, PR #1, archivado en `openspec/changes/archive/2026-11-24-c-01-foundation-monorepo/`)
- **Scope**:
  - Monorepo pnpm + Turborepo: `apps/mobile` (Expo + Expo Router), `apps/web` (Next.js App Router), `packages/shared`, `packages/ui-tokens`, `supabase/` (`migrations/`, `functions/`, `tests/`, `seed.sql`), `data/importadores/`.
  - TypeScript estricto, ESLint, Prettier, Vitest en `packages/shared`, alias de paths, scripts `dev`, `build`, `lint`, `test` en Turborepo.
  - `.env.example` con las variables de `08_arquitectura_propuesta.md` (`EXPO_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VISION_*`, etc.), sin valores reales.
  - Supabase CLI inicializado (`supabase init`, proyecto local con Docker), pgTAP habilitado y CI base (lint + test + pgTAP).
  - Generación de tipos de la base (`supabase gen types`) consumida por `packages/shared`.
  - Tests: `pnpm build` y `pnpm test` verdes en limpio; arranque de ambas apps con pantalla vacía.
- **Dependencias**: ninguna
- **Governance**: BAJO
- **Leer antes**:
  - `knowledge-base/08_arquitectura_propuesta.md` §Estructura de directorios, §Variables de entorno
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-01, DD-02, DD-09
  - `knowledge-base/02_descripcion_general.md`

### [C-02] `db-tenancy-identidad-rls`
- **Estado**: `[x]` hecho (2026-11-30, PR #5, archivado en `openspec/changes/archive/2026-11-30-c-02-db-tenancy-identidad-rls/`)
- **Scope**:
  - Migración 001: tablas `plan`, `gimnasio` (= cadena, DD-10; incluye `modulo_qr_maquinas` en `false`, RN-EJ-09), `sede`, `perfil` (1:1 con `auth.users`), `membresia`, `membresia_sede` (sedes de staff y sedes habituales del socio con su origen) e `invitacion` (con `sede_id` opcional). Columnas `creado_en`/`actualizado_en`, borrado lógico donde corresponda y `zona_horaria` por cadena, con override por sede (SU-13).
  - Constraint `unique (usuario_id, gimnasio_id, rol)`; roles `socio | entrenador | admin_sede | jefe_admin | profesional` (DD-12); flag `es_superadmin` en `perfil`.
  - Helpers SQL `es_miembro(gimnasio_id, rol)`, `alcanza_sede(sede_id, rol)`, `es_superadmin()`, `es_entrenador_de(socio_id)` (comparten sede + consentimiento); stub de `tiene_consentimiento(usuario_id, tipo)` que completa C-06.
  - Hook de claims del JWT que agrega `gimnasios` y `roles` (membresías activas). La cadena activa la elige la app (DD-11).
  - RLS (`enable` + `force` en tablas sensibles) para todas las tablas del change:
    - `jefe_admin` gestiona sedes y admins de sede;
    - `admin_sede` gestiona entrenadores de su sede;
    - el socio gestiona sus sedes habituales;
    - gimnasio `suspendido` en modo solo lectura (RN-TE-04).
  - Trigger de creación de `perfil` al registrarse un usuario.
  - Seed inicial (`seed.sql`): plan "Demo"; "Cadena Norte" (sedes Centro y Norte) y "Cadena Sur" con marca distinta; usuarios de prueba por rol (superadmin, jefe de admins por cadena, varios admins en una sede, entrenador en dos sedes, 3 socios con distintas sedes y uno menor, profesional, y un socio en las dos cadenas); invitaciones activas. Datos siempre ficticios.
  - Tests pgTAP:
    - aislamiento entre cadenas y entre roles;
    - acceso cruzado denegado;
    - alcance por sede (un admin de sede no gestiona otra sede; el entrenador solo ve socios de sus sedes con consentimiento);
    - suspensión en solo lectura.
- **Dependencias**: `C-01`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/04_modelo_de_datos.md` §Tenancy e identidad, §Seed data inicial
  - `knowledge-base/03_actores_y_roles.md` §RBAC
  - `knowledge-base/05_reglas_de_negocio.md` §Tenancy (RN-TE), §Privacidad (RN-PV-05)
  - `knowledge-base/08_arquitectura_propuesta.md` §Seguridad
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-03, DD-05, DD-10, DD-11, DD-12, SU-01, SU-05

### [C-03] `shared-domain-package`
- **Estado**: `[x]` hecho (2026-11-30, PR #3, archivado en `openspec/changes/archive/2026-11-30-c-03-shared-domain-package/`)
- **Scope**:
  - `packages/shared`: enums (equipamiento, músculos, tipos de ejercicio, roles, tipos de consentimiento), esquemas Zod de entidades y de input, tipos de la base generados.
  - Cálculos de dominio puros y testeados: 1RM Epley con tope de 12 reps (RN-PR-01), volumen con regla de asistido (RN-EN-07), Mifflin-St Jeor + factor de actividad + reparto de macros (RN-NU-01, RN-NU-02), validación del 15 % de kcal vs macros (RN-AL-04), conversión kg/lb (RN-EN-09), reparto muscular 1 / 0,5 (RN-PR-04), cálculo de racha semanal (RN-PR-03).
  - `packages/ui-tokens`: puente a `design-system/tokens.css` para móvil y web (tokens de color, tipografía, espaciado, radios, movimiento).
  - Tests Vitest de todos los cálculos con casos borde (series de calentamiento, asistido sin peso corporal registrado, menor de 18 años).
- **Dependencias**: `C-01`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/05_reglas_de_negocio.md` §Entrenamiento (RN-EN), §Progreso (RN-PR), §Nutrición (RN-NU), §Alimentos (RN-AL)
  - `knowledge-base/08_arquitectura_propuesta.md` §Patrones aplicados
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-07, SU-06 a SU-11
  - `design-system/README.md` y `design-system/tokens.css`

### [C-04] `mobile-shell-theming-i18n`
- **Estado**: `[x]` hecho (2026-11-30, PR #7, archivado en `openspec/changes/archive/2026-11-30-c-04-mobile-shell-theming-i18n/`)
- **Scope**:
  - Estructura `apps/mobile`: Expo Router con grupos `(auth)` y `(tabs)/inicio|entrenamiento|nutricion|perfil` (cuatro pestañas, IN-06), pantallas vacías con estados vacíos.
  - Theming por tokens: tema oscuro/claro, tamaño de texto, colores de acento del gimnasio activo inyectados en runtime (RN-TE-03) con valores por defecto de la plataforma.
  - i18n es-AR (RN-GL-01), unidades kg/lb de presentación, preferencias del perfil (US-004).
  - Cliente de Supabase con `anon key` y almacenamiento seguro de sesión; contexto de gimnasio activo (SU-01).
  - Componentes base del design system (botones, inputs, tarjetas, listas, tab bar) con estados.
  - Tests: render de tabs, cambio de tema, conversión de unidades.
  - **Visual: SI** — requiere mockup aprobado antes de `apply` (política `system-and-mockups`).
- **Dependencias**: `C-01`, `C-03`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-004
  - `knowledge-base/08_arquitectura_propuesta.md` §Patrones (theming), §Estructura de directorios
  - `knowledge-base/10_preguntas_abiertas.md` IN-06
  - `design-system/README.md`, `design-system/components.html`

### [C-51] `app-por-cadena`
- **Estado**: `[x]` hecho (2026-11-30, PR #9, archivado en `openspec/changes/archive/2026-11-30-c-51-app-por-cadena/`)
- **Scope** (DD-13, decidido por el usuario el 2026-11-30):
  - Migración: el `perfil` global queda como cuenta (identidad) y los datos personales y las preferencias pasan a `perfil_cadena` (persona × cadena), creado al activarse la primera membresía; RLS y tests pgTAP de aislamiento entre cadenas de la misma persona.
  - RPC pública `estado_servicio(slug)` (solo el estado: activo, suspendido o baja) para el interruptor de servicio.
  - App móvil: configuración por cliente (`apps/mobile/clientes/`, `app.config.ts`, `APP_CLIENTE`), app fija a su cadena (se quitan la cadena activa y "Cambiar de gimnasio"), bienvenida con la marca del gimnasio, pantallas "Todavía no sos parte de…" y "Servicio finalizado", aviso de servicio suspendido.
  - KB: DD-13 (reemplaza DD-11 y en parte DD-05), PA-17 y arquitectura.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-02`, `C-04`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-10, DD-12, DD-13
  - `knowledge-base/08_arquitectura_propuesta.md` §Patrones, §Variables de entorno

### [C-05] `auth-email-google-apple`
- **Estado**: `[x]` hecho (2026-12-01, PR #11, archivado en `openspec/changes/archive/2026-12-01-c-05-auth-email-google-apple/`). Pendiente manual: prueba real de Google y Apple con credenciales (C-49).
- **Scope**:
  - Supabase Auth: email y contraseña, Google OAuth, Sign in with Apple (obligatorio en iOS si hay Google, RN-AU-01); recuperar contraseña por email.
  - Móvil: pantallas bienvenida, registro, login, recuperar contraseña (US-001), dentro de la app de una cadena (DD-13: reemplazan el ingreso de desarrollo de C-04); refresh de JWT y cierre de sesión.
  - Web: `/login` y `/recuperar-clave` en `apps/web`, middleware de sesión y helper de servidor con cliente Supabase SSR.
  - Carga de nombre, apellido, fecha de nacimiento (para detectar menores, RN-AU-04) y sexo en el `perfil_cadena` de la cadena de la app (DD-13); la cuenta global no guarda datos personales.
  - Rate limiting y mensajes de error sin filtrar información de existencia de cuentas.
  - Tests: flujo de login por cada proveedor (mock), sesión expirada, recuperación, acceso a ruta protegida sin sesión.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-02`, `C-04`, `C-51`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-13
  - `knowledge-base/06_funcionalidades.md` US-001
  - `knowledge-base/05_reglas_de_negocio.md` RN-AU-01, RN-AU-04
  - `knowledge-base/03_actores_y_roles.md` §Rutas públicas
  - `knowledge-base/08_arquitectura_propuesta.md` §Seguridad, §Variables de entorno

### [C-06] `consentimientos-privacidad-legal`
- **Estado**: `[x]` hecho (2026-12-01, PR #15, archivado en `openspec/changes/archive/2026-12-01-c-06-consentimientos-privacidad-legal/`). Pendiente: revisión legal de los textos provisorios (C-49) y pedido de autorización al tutor (C-52).
- **Scope**:
  - Migración: tabla `consentimiento` **por cadena** (`gimnasio_id`, decisión del usuario 2026-12-01) con historial inmutable (`version_texto`, `otorgado_en`, `retirado_en`, `ip`, `user_agent`); tipos `registro_nutricional | fotos_ia | compartir_entrenador | compartir_profesional | terminos | privacidad | autorizacion_tutor`. Sin escritura directa: RPC `otorgar_consentimiento` y `retirar_consentimiento`.
  - Implementación real de `tiene_consentimiento(usuario_id, gimnasio_id, tipo)` usada por RLS; retirar corta el acceso en la siguiente consulta (RN-CO-03). Con "compartir con el entrenador" se comparten solo entrenamientos (PA-03).
  - Onboarding móvil: términos y privacidad, consentimientos separados, aviso "no reemplaza la consulta con un profesional" (RN-PV-06); Perfil > Privacidad para retirar/otorgar.
  - Menores: bloqueo del registro nutricional sin `tutor_autorizado_en` (RN-AU-04). El pedido de autorización al tutor se separó en C-52.
  - Textos legales provisorios y versionados en `packages/shared` (revisión legal en C-49).
  - Páginas web públicas `/privacidad` y `/terminos`.
  - Auditoría: el superadmin lee el historial completo (RLS).
  - Tests pgTAP: nadie lee consentimientos ajenos, el retiro es inmediato, el historial no se puede borrar ni editar.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-05`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-003
  - `knowledge-base/05_reglas_de_negocio.md` §Consentimientos (RN-CO), §Privacidad (RN-PV), RN-AU-04
  - `knowledge-base/04_modelo_de_datos.md` §consentimiento
  - `knowledge-base/10_preguntas_abiertas.md` IN-04, PA-03, PA-09

### [C-07] `invitaciones-canje-alta`
- **Estado**: `[x]` hecho (2026-12-01, PR #13, archivado en `openspec/changes/archive/2026-12-01-c-07-invitaciones-canje-alta/`). Pendiente manual: escáner con cámara real en un development build.
- **Scope**:
  - RPC `canjear_invitacion` (no Edge Function, decisión del usuario 2026-12-01): valida vencimiento y usos, crea `membresia` e incrementa `usos` en una transacción; idempotente si ya es socio (Flujo 1).
  - Códigos cortos y legibles, rol de la invitación, `usos_max`, `vence_en`; límite de intentos fallidos por usuario.
  - Código de mostrador temporal para el Jefe y los admins de sede (pedido del usuario): usos ilimitados, QR en pantalla, se anula al cerrarla.
  - **Invitación atada a email** (RN-AU-06): solo la canjea una cuenta con ese email verificado. Al registrarse con un email que tiene una invitación pendiente, el canje es automático, sin escribir el código.
  - Móvil: ingreso de código y escaneo de QR (expo-camera) desde la bienvenida y desde "Todavía no sos parte de…" (C-51); solo se aceptan invitaciones de la cadena de la app (DD-13); errores claros (vencido, agotado, inexistente; un código de otro gimnasio se informa como inexistente) y refresh de claims (US-002).
  - Web: landing pública `/invitacion/[codigo]` con la marca del gimnasio y enlaces a las tiendas.
  - Continuación hacia el onboarding de consentimientos (C-06).
  - Tests: carrera de dos canjes simultáneos con el último uso, código vencido, mismo usuario dos veces, aislamiento entre gimnasios, invitación atada a email canjeada por otra cuenta (rechazada) y canje automático al registrarse con el email invitado.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-05`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/07_flujos_principales.md` §Flujo 1
  - `knowledge-base/06_funcionalidades.md` US-002
  - `knowledge-base/05_reglas_de_negocio.md` RN-AU-02, RN-AU-03, RN-TE-03
  - `knowledge-base/03_actores_y_roles.md` §Rutas públicas

### [C-08] `superadmin-minimo-gimnasios-invitaciones`
- **Estado**: `[x]` hecho (2026-12-05, PR #37, archivado en `openspec/changes/archive/2026-12-05-c-08-superadmin-minimo-gimnasios-invitaciones/`). Panel `/plataforma` y `pnpm tools:crear-gimnasio`; mails contra Mailpit (Resend sin cuenta todavía, `MAIL_REMITENTE` TBD). Envío real con Resend probado el 2026-12-06.
- **Scope**:
  - Resolución de IN-03 y US-090 en F1: pantalla web mínima en `apps/web/(plataforma)` solo para superadmin, para crear y suspender cadenas, sus sedes, asignar plan, cargar la marca, crear el Jefe de Administradores inicial y generar códigos de invitación (con QR descargable).
  - **Alta masiva inicial de socios** (RN-AU-06):
    - subir el CSV de socios activos de una cadena (nombre, email, sede), con validación de filas y reporte de errores;
    - generar una invitación de un uso por email y mandar los mails;
    - ver el avance (sumados y pendientes) y reenviar.
  - Server Actions con service role solo en servidor; verificación de `es_superadmin` en cada acción; log de acciones de superadmin.
  - Servicio de envío de mails transaccionales con la marca de la cadena (movido desde C-07; Resend, elegido el 2026-12-01; secretos solo en servidor), para las invitaciones individuales.
  - Script CLI equivalente documentado como alternativa (`pnpm tools:crear-gimnasio`).
  - Checklist de alta de un cliente nuevo (DD-13): archivo en `apps/mobile/clientes/`, slug de la cadena, assets de marca y cuentas de tienda del gimnasio.
  - Tests: usuario no superadmin recibe 403, creación de gimnasio e invitación end-to-end.
  - **Visual: SI** — requiere mockup aprobado antes de `apply` (puede ser una pantalla simple).
- **Dependencias**: `C-07`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/10_preguntas_abiertas.md` IN-03
  - `knowledge-base/06_funcionalidades.md` US-090
  - `knowledge-base/03_actores_y_roles.md` §RBAC (Superadmin)
  - `knowledge-base/08_arquitectura_propuesta.md` §Seguridad (secretos)

### [C-52] `autorizacion-tutor`
- **Estado**: `[x]` hecho (2026-12-14, PR #88, archivado en `openspec/changes/archive/2026-12-14-c-52-autorizacion-tutor/`). Separado de C-06 el 2026-12-01 (decisión del usuario). Probado en teléfono por las dos vías (2026-12-14). Pendiente (C-49): `EXPO_PUBLIC_SITIO_URL` en EAS y revisión legal.
- **Scope**:
  - Pedido de autorización del tutor para el registro nutricional de un socio menor (PA-09 = c, RN-AU-04), por dos vías:
    - **email**: el socio escribe el email del tutor; se manda un enlace de un solo uso, con vencimiento, a una página web pública donde el tutor autoriza;
    - **en el gimnasio**: QR o código en la app del socio que el admin de sede valida en la recepción, con la firma del tutor.
  - Al autorizar se completa `perfil_cadena.tutor_autorizado_en` y queda un consentimiento `autorizacion_tutor` en el historial; el tutor solo habilita la nutrición (no ve los datos del socio).
  - Mails con **Resend** (proveedor elegido por el usuario el 2026-12-01; clave solo en servidor). Si C-08 ya configuró el servicio de mails, se reutiliza.
  - Móvil: habilita "Pedir autorización" en Nutrición y en Privacidad (hoy deshabilitado por C-06).
  - Tests: enlace vencido o ya usado, tutor que autoriza, menor que se intenta autorizar a sí mismo, validación en recepción por un admin de otra sede (rechazada).
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-06`
- **Governance**: CRITICO (menores y consentimiento)
- **Leer antes**:
  - `knowledge-base/05_reglas_de_negocio.md` RN-AU-04
  - `knowledge-base/10_preguntas_abiertas.md` PA-09

### [C-53] `nutricion-favoritos-copias-historial`
- **Estado**: `[x]` hecho (2026-12-09, PR #53, archivado en `openspec/changes/archive/2026-12-09-c-53-nutricion-favoritos-copias-historial/`). Separado de C-23 el 2026-12-07 (decisión del usuario).
- **Scope**:
  - Favoritos y comidas guardadas (`comida_guardada` de C-20) para cargar varios ítems de una vez (RN-NU-07).
  - Copiar una comida o un día entero a otra fecha (origen `copia`).
  - Historial semanal y mensual con promedios contra la meta (US-052).
  - Limpieza de comidas que quedaron sin ítems.
  - Tests: copia de día con snapshot nuevo, promedios con días sin registros, comida guardada con alimento dado de baja.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-23`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-051, US-052
  - `knowledge-base/05_reglas_de_negocio.md` RN-NU-05 a RN-NU-07
  - `knowledge-base/04_modelo_de_datos.md` §comida_guardada, §registro_comida
  - `openspec/specs/consentimientos/spec.md`

---

## FASE 2 — Ejercicios, rutinas y entrenamiento en vivo (MVP, parte 2)

> La biblioteca (C-09 a C-11) y las rutinas (C-12, C-13) se pueden avanzar en paralelo con la rama de consentimientos (C-06, C-07). La sesión en vivo (C-16) necesita rutinas y offline.

### [C-09] `db-ejercicios-maquinas-rls`
- **Estado**: `[x]` hecho (2026-12-02, PR #17, archivado en `openspec/changes/archive/2026-12-02-c-09-db-ejercicios-maquinas-rls/`). Pendiente de decisión del usuario: si se usa el módulo de máquinas con QR.
- **Scope**:
  - Migración 002: `ejercicio` (ámbito `global | gimnasio | personal`, check de coherencia con `gimnasio_id`/`usuario_id`, `duplicado_de`, `borrado_en`), `maquina`, `maquina_ejercicio` (`codigo_qr` único).
  - Extensiones `pg_trgm` y `unaccent`; índices trigram sobre `nombre` y `(equipamiento, musculo_primario)`.
  - RLS: globales lectura para todos y CRUD solo superadmin; del gimnasio CRUD admin; personales CRUD propio (RN-EJ-05).
  - RPC de búsqueda sin acentos con filtros de equipamiento y músculo. "Recientes" pasó a C-14 (sale de los entrenamientos; decisión del usuario 2026-12-02).
  - Clave estable (`clave`) en los ejercicios globales para el upsert de C-10; el ejercicio personal también lleva la cadena (DD-13).
  - Máquinas: se construyen las tablas, pero el módulo sigue opcional y apagado por defecto; si se usa o no se decide más adelante (usuario, 2026-12-02).
  - Tests pgTAP de las tres ámbitos y del acceso cruzado entre gimnasios.
- **Dependencias**: `C-02`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/04_modelo_de_datos.md` §ejercicio, §maquina
  - `knowledge-base/05_reglas_de_negocio.md` §Ejercicios (RN-EJ)
  - `knowledge-base/03_actores_y_roles.md` §RBAC (Ejercicios, Máquinas)

### [C-10] `seed-biblioteca-ejercicios`
- **Estado**: `[x]` hecho (2026-12-08, PR #49, archivado en `openspec/changes/archive/2026-12-08-c-10-seed-biblioteca-ejercicios/`).
- **Scope**:
  - Biblioteca global versionada en `data/ejercicios/ejercicios.json` (322 ejercicios propios, en español rioplatense): todos los músculos, equipamientos y tipos, con músculos secundarios, instrucciones y errores comunes (RN-EJ-01, RN-EJ-02). Conserva la clave y el nombre de los 12 ejercicios del seed.
  - Sin imágenes: `media_path` vacío (PA-04, resuelta para el lanzamiento el 2026-12-08); las imágenes propias o con licencia (RN-EJ-07) van en un change aparte. Un entrenador revisa las instrucciones antes del lanzamiento (C-49).
  - Plantillas generales (Torso/Pierna, Empuje/Tracción/Pierna, Cuerpo completo para principiantes) en `data/ejercicios/plantillas.json`, cargadas por `rutina.clave` sin duplicarlas (C-12, design D9).
  - Validación con Zod en `packages/shared` (`revisarBiblioteca`) y carga idempotente por clave con `pnpm tools:importar-ejercicios` (funciones `importar_ejercicios` e `importar_plantillas`, solo service role): no revive bajas del superadmin, no toca la foto ni cambia el tipo de un ejercicio existente.
  - Tests: pgTAP de la carga, revisión de la biblioteca versionada (≥ 300, cobertura, sin duplicados, seed conservado) y carga doble contra la base local.
- **Dependencias**: `C-09`, `C-12` (para las plantillas)
- **Governance**: BAJO
- **Leer antes**:
  - `knowledge-base/05_reglas_de_negocio.md` RN-EJ-01, RN-EJ-02, RN-EJ-03, RN-EJ-07
  - `knowledge-base/04_modelo_de_datos.md` §ejercicio, §Seed data inicial
  - `knowledge-base/10_preguntas_abiertas.md` PA-04

### [C-11] `mobile-biblioteca-ejercicios`
- **Estado**: `[x]` hecho (2026-12-02, PR #19, archivado en `openspec/changes/archive/2026-12-02-c-11-mobile-biblioteca-ejercicios/`)
- **Scope**:
  - Pantallas de buscador por nombre (sin acentos) con filtros de equipamiento y músculo y sección "Recientes" (US-010); ficha del ejercicio con instrucciones, errores comunes e historial personal.
  - Crear ejercicio personalizado con obligatorios nombre, equipamiento, músculo primario y tipo; opcionales media y secundarios; duplicar y editar la copia (US-011).
  - Bucket privado de Storage (con sus políticas) y subida de media del ejercicio personal (movido desde C-09).
  - "Recientes" se muestra vacío hasta que C-14 agregue la RPC.
  - Tests: búsqueda con acentos, validación de obligatorios, duplicado conserva `duplicado_de`.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-04`, `C-05`, `C-09`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-010, US-011
  - `knowledge-base/05_reglas_de_negocio.md` RN-EJ-02 a RN-EJ-06
  - `knowledge-base/08_arquitectura_propuesta.md` §Estructura (features/ejercicios)

### [C-12] `db-rutinas-plantillas-asignacion`
- **Estado**: `[x]` hecho (2026-12-02, PR #21, archivado en `openspec/changes/archive/2026-12-02-c-12-db-rutinas-plantillas-asignacion/`)
- **Scope**:
  - Migración 003: `carpeta_rutina`, `rutina` (propietario `socio | entrenador | gimnasio | plataforma`, `es_plantilla`, `origen_rutina_id`), `ejercicio_de_rutina` (superseries, objetivos, rango de reps, descanso), `asignacion_rutina`.
  - RLS: rutinas propias CRUD del socio; plantillas generales lectura; del gimnasio CRUD admin; asignadas lectura del socio y CRUD del entrenador sobre asignados.
  - RPC de copia de plantilla a "Mis rutinas" (RN-RU-04).
  - Seed: plantillas generales Torso/Pierna, Empuje/Tracción/Pierna, Cuerpo completo principiantes, y una rutina asignada de ejemplo (IN-05).
  - Tests pgTAP: el socio no edita el original asignado pero sí lo copia (RN-RU-03).
- **Dependencias**: `C-09`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/04_modelo_de_datos.md` §carpeta_rutina, §rutina, §ejercicio_de_rutina, §asignacion_rutina
  - `knowledge-base/05_reglas_de_negocio.md` §Rutinas (RN-RU)
  - `knowledge-base/10_preguntas_abiertas.md` IN-05

### [C-13] `mobile-rutinas`
- **Estado**: `[x]` hecho (2026-12-02, PR #23, archivado en `openspec/changes/archive/2026-12-02-c-13-mobile-rutinas/`)
- **Scope**:
  - Crear y editar rutinas con ejercicios ordenados y objetivos, carpetas, reordenar manteniendo presionado, superseries y circuitos (US-020).
  - "Explorar" plantillas generales, del gimnasio y de entrenadores; copiar a "Mis rutinas" (US-021).
  - Lista de rutinas asignadas con etiqueta del entrenador, solo lectura y copiable (US-022, parte F1).
  - Rutinas no verificadas por el gimnasio: no hay casilla aparte. Lo cubre la sección "Rutinas que armás vos" de los términos y condiciones (versión `2026-12-provisorio-2`, agregada en C-12 a pedido del usuario el 2026-12-02), que el socio acepta al registrarse.
  - Tests: reordenamiento, agrupación en superserie, copia independiente de la plantilla.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-11`, `C-12`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-020, US-021, US-022
  - `knowledge-base/05_reglas_de_negocio.md` RN-RU-01 a RN-RU-04
  - `knowledge-base/04_modelo_de_datos.md` §rutina, §ejercicio_de_rutina

### [C-14] `db-entrenamiento-sync-rpc`
- **Estado**: `[x]` hecho (2026-12-02, PR #25, archivado en `openspec/changes/archive/2026-12-02-c-14-db-entrenamiento-sync-rpc/`)
- **Scope**:
  - Migración 004: `entrenamiento` (UUID del cliente, `version`, `visible_entrenador`, `borrado_en`), `ejercicio_de_entrenamiento`, `serie_registrada` (checks por tipo de ejercicio), `record_personal`, `comentario`.
  - RPC `sync_entrenamiento`: upsert idempotente por UUID + `version`, fusión de series por UUID (SU-04), validación de campos según tipo (RN-EJ-03), recálculo autoritativo de volumen y récords (RN-PR-02) devolviendo el estado final.
  - RLS: CRUD propio; el entrenador solo lee entrenamientos con consentimiento `compartir_entrenador` vigente y `visible_entrenador = true` (IN-02); admin y superadmin solo agregados.
  - Bucket privado `fotos-entreno` con políticas de Storage por `usuario_id/...`.
  - Una sola sesión en vivo activa por socio y dispositivo (RN-EN-11).
  - RPC de ejercicios "recientes" del socio en su cadena (movida desde C-09; la consume la biblioteca de C-11).
  - Lectura de los ejercicios personales que aparecen en entrenamientos compartidos con el entrenador (pendiente de C-09; ver también C-40).
  - Tests pgTAP y de la RPC: idempotencia ante reintento, no se pierden series, conflicto con versión mayor, acceso cruzado.
- **Dependencias**: `C-03`, `C-06`, `C-12`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/04_modelo_de_datos.md` §entrenamiento, §serie_registrada, §record_personal
  - `knowledge-base/07_flujos_principales.md` §Flujo 2
  - `knowledge-base/05_reglas_de_negocio.md` RN-EN-01 a RN-EN-11, RN-PR-01, RN-PR-02
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-04, SU-04
  - `knowledge-base/10_preguntas_abiertas.md` IN-02

### [C-15] `mobile-offline-sqlite-outbox`
- **Estado**: `[x]` hecho (2026-12-04, PR #27, archivado en `openspec/changes/archive/2026-12-04-c-15-mobile-offline-sqlite-outbox/`). Pendiente manual: prueba en un teléfono (modo avión real, cierre forzado y vuelta de la red), que pasa a la verificación de C-16.
- **Scope**:
  - Capa `src/offline/`: SQLite local, esquema local, caché de la última sesión por ejercicio (para "Anterior"), cola `outbox`, sincronizador con backoff y estado "pendiente de sincronizar".
  - Detección de sesión `en_curso` al abrir la app para retomarla; descarte local sin sincronizar (RN-EN-08).
  - Sincronización de rutinas y ejercicios necesarios para entrenar sin señal; subida diferida de la foto del entreno.
  - Tests: modo avión completo, cierre forzado a mitad de sesión, reintentos sin duplicados, 100 % de series conservadas.
- **Dependencias**: `C-04`, `C-14`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/07_flujos_principales.md` §Flujo 2
  - `knowledge-base/08_arquitectura_propuesta.md` §Patrones (offline-first con outbox, IDs en cliente)
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-04, SU-04
  - `knowledge-base/05_reglas_de_negocio.md` RN-EN-01, RN-EN-11

### [C-16] `mobile-sesion-en-vivo`
- **Estado**: `[x]` hecho (2026-12-04, PR #29, archivado en `openspec/changes/archive/2026-12-04-c-16-mobile-sesion-en-vivo/`). Prueba manual en iPhone con Expo Go, incluida la heredada de C-15; el canal de notificación "Descanso" de Android queda sin probar en un teléfono. El descanso se aparta de RN-EN-04 (DD-14).
- **Scope**:
  - Pantalla de sesión: cronómetro, botón de descanso, "Terminar"; tabla por ejercicio con Serie, Anterior, Kg, Reps y check; precarga con la sesión anterior o con el objetivo de la rutina (RN-EN-02, RN-EN-03).
  - Temporizador de descanso al marcar la serie, con sonido, vibración y notificación local en segundo plano (RN-EN-04).
  - Tipos de serie, RPE/RIR excluyentes, notas por ejercicio, agregar/reemplazar/reordenar ejercicios, descartar con confirmación; columnas según tipo de ejercicio (US-030).
  - Entrenar con rutina o vacío; QR de máquina fuera de alcance (llega en C-38).
  - Tests: registrar una serie en menos de 3 segundos con una mano (verificación manual), temporizador en segundo plano, columnas por tipo.
  - Verificación manual heredada de C-15 (tarea 9.2): en un teléfono Android, entrenar en modo avión real, cerrar la app desde el sistema a mitad de la sesión y retomarla, y al volver la red ver el entrenamiento en Supabase.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-13`, `C-15`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-030, US-031
  - `knowledge-base/05_reglas_de_negocio.md` RN-EN-02 a RN-EN-07, RN-EJ-03
  - `knowledge-base/07_flujos_principales.md` §Flujo 2
  - `knowledge-base/01_vision_y_objetivos.md` §Métricas de éxito

### [C-17] `sesion-resumen-records-visibilidad`
- **Estado**: `[x]` hecho (2026-12-04, PR #31, archivado en `openspec/changes/archive/2026-12-04-c-17-sesion-resumen-records-visibilidad/`). Resumen editable después de guardar (D2-A) y récords confirmados por el servidor (D3-A); la preferencia "visible por defecto" vive en Perfil → Privacidad (`perfil_cadena.entrenos_visibles_entrenador`). Prueba manual en iPhone con Expo Go.
- **Scope**:
  - Resumen al terminar: duración, volumen, series, récords nuevos y músculos trabajados, calculados en cliente con `packages/shared` y confirmados por el servidor (US-032).
  - Título, foto del entreno y visibilidad para el entrenador (por defecto privada, RN-EN-10); preferencia "visible por defecto" en Perfil, condicionada al consentimiento `compartir_entrenador` (IN-02).
  - Celebración de récord nuevo con registro en `record_personal`.
  - Tests: warm-up no cuenta para récords ni volumen, visibilidad respeta el consentimiento.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-16`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-032
  - `knowledge-base/05_reglas_de_negocio.md` RN-EN-05, RN-EN-07, RN-EN-10, RN-PR-02
  - `knowledge-base/10_preguntas_abiertas.md` IN-02

### [C-18] `mobile-progreso-estadisticas`
- **Estado**: `[x]` hecho (2026-12-04, commit 3023df8 en `change/c-18-mobile-progreso-estadisticas`, archivado en `openspec/changes/archive/2026-12-04-c-18-mobile-progreso-estadisticas/`). Cuatro pestañas con Progreso desde Inicio y progreso por ejercicio en la ficha (D1-A); mejor serie por 1RM (D5-A); gráficos propios con react-native-svg (D6-A); mapa muscular con figura provisoria y lista accesible (D7-A). Prueba manual en iPhone con Expo Go.
- **Scope**:
  - Estadísticas generales: total de entrenamientos, gráfico semanal (Duración / Volumen / Repeticiones) con selector de período, calendario con días entrenados y racha semanal (US-040, US-080 parte racha).
  - Progreso por ejercicio: mejor peso, mejor serie, volumen por sesión, reps totales, 1RM estimado, gráfico de evolución y récords con fecha (US-041).
  - Mapa muscular semanal sobre cuerpo coloreado, 1 por músculo primario y 0,5 por secundario (US-042).
  - Tests: cálculo de racha en lunes a domingo hora local, 1RM con tope de 12 reps.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-17`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-040, US-041, US-042
  - `knowledge-base/05_reglas_de_negocio.md` RN-PR-01 a RN-PR-04
  - `knowledge-base/09_decisiones_y_supuestos.md` SU-08, SU-09

### [C-19] `exportar-historial-csv`
- **Estado**: `[x]` hecho (2026-12-08, PR #51, archivado en `openspec/changes/archive/2026-12-08-c-19-exportar-historial-csv/`).
- **Scope** (decisiones del usuario del 2026-12-08):
  - Exportación en CSV con una fila por serie completada (calentamiento incluido; sin series borradas ni sin marcar), desde Perfil → "Exportar mi historial" (US-044, RN-PR-05). Columnas: fecha y hora local, entrenamiento, ejercicio, tipo de ejercicio, serie, tipo de serie, peso, repeticiones, duración (s), distancia (m), RPE y RIR.
  - Peso en la unidad que eligió el socio ("Peso (lb)" convertido con dos decimales); distancia en metros y duración en segundos. Formato para planillas en español: UTF-8 con BOM, `;` y coma decimal.
  - Necesita conexión: RPC `series_para_exportar` (security invoker) más lo del teléfono sin sincronizar, sin duplicar. El archivo `historial-AAAA-MM-DD.csv` se arma en el teléfono (`historialACsv` en `packages/shared`) y se comparte con `expo-sharing`.
  - Tests: pgTAP `420_series_para_exportar`, Vitest del CSV y Jest de la mezcla y de la pantalla por escenario.
  - **Visual: SI** — requiere mockup aprobado antes de `apply` (flujo mínimo dentro de Perfil).
- **Dependencias**: `C-14`, `C-04`
- **Governance**: BAJO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-044
  - `knowledge-base/05_reglas_de_negocio.md` RN-PR-05, RN-EN-09

---

## FASE 3 — Nutrición, privacidad del titular y cierre del MVP

> La rama de nutrición (C-20 a C-24) arranca apenas están los consentimientos (C-06) y corre en paralelo con la rama de entrenamiento. En F1 la nutrición funciona solo online (PA-06 resuelto como supuesto).

### [C-20] `db-nutricion-alimentos-rls`
- **Estado**: `[x]` hecho (2026-12-05, archivado en `openspec/changes/archive/2026-12-05-c-20-db-nutricion-alimentos-rls/`). Migración `20261213120000_nutricion.sql` con 9 tablas. RLS: solo el titular, con membresía de socio y consentimiento `registro_nutricional` vigente. Snapshot calculado por la base. La carga rápida es un ítem `rapida`. "Bajar grasa" bloqueado para menores y sin fecha de nacimiento. Tests pgTAP 310, 320 y 330.
- **Scope**:
  - Migración 005: `meta_nutricional`, `alimento` (ámbito global/personal, fuente, `verificado`), `porcion_alimento`, `receta`, `ingrediente_receta`, `comida_guardada`, `registro_comida`, `item_registro_comida` (snapshot de macros congelado), `registro_agua`.
  - RLS: todo lo personal solo del propio socio y condicionado a consentimiento `registro_nutricional` vigente; **el admin del gimnasio y el superadmin nunca leen registros de comida** (RN-GI-04, soporte solo por PA-15).
  - Políticas del profesional externo y del entrenador sobre nutrición en blanco (se completan en F2); `puede_editar_metas` queda como futuro.
  - Bloqueo de objetivo de déficit para menores (RN-NU-08) como check en la base; `fecha_local` del registro además de UTC.
  - Índices trigram + `unaccent` sobre `alimento.nombre` y por `codigo_barras`.
  - Tests pgTAP: admin del gimnasio y otro gimnasio no ven comidas, retiro del consentimiento bloquea el acceso, snapshot no cambia al corregir un alimento.
- **Dependencias**: `C-02`, `C-06`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/04_modelo_de_datos.md` §Nutrición (meta_nutricional a registro_agua)
  - `knowledge-base/05_reglas_de_negocio.md` RN-NU-04 a RN-NU-08, RN-GI-04, RN-PV-01, RN-PV-05
  - `knowledge-base/03_actores_y_roles.md` §RBAC (Registro de comidas)
  - `knowledge-base/10_preguntas_abiertas.md` PA-10, PA-15

### [C-21] `import-alimentos-argenfoods-usda`
- **Estado**: `[x]` hecho (2026-12-07, PR #41, archivado en `openspec/changes/archive/2026-12-07-c-21-import-alimentos-argenfoods-usda/`). 561 alimentos de USDA en español y 51 comidas típicas con receta citada. Pendiente: revisión de los platos con nutricionista (PA-07) y licencia de USDA (C-49).
- **Scope**:
  - Catálogo global desde USDA FoodData Central: lista elegida de 400 a 600 alimentos con nombre en español rioplatense, categoría, sinónimos y porciones caseras; valores por 100 g sacados de la descarga oficial (decisión del usuario 2026-12-07).
  - 40 a 60 comidas típicas argentinas con fuente `plataforma`, calculadas desde los ingredientes de una receta publicada (enlace citado) y su peso cocido.
  - Sin ARGENFOODS: el usuario no puede conseguir la tabla (PA-16 sigue abierta).
  - Columna `alimento.sinonimos` y función `importar_alimentos` (solo service role): idempotente por `(fuente, fuente_ref)`, no toca verificado ni baja, nunca borra porciones. Comando `pnpm tools:importar-alimentos`.
  - Tests: sin duplicados, macros coherentes con kcal dentro del margen (excepciones con motivo), porciones con gramos > 0, todas las categorías cubiertas.
- **Dependencias**: `C-20`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/04_modelo_de_datos.md` §alimento, §porcion_alimento, §Seed data inicial
  - `knowledge-base/05_reglas_de_negocio.md` RN-AL-01, RN-AL-02
  - `knowledge-base/10_preguntas_abiertas.md` PA-16

### [C-22] `mobile-nutricion-objetivos-metas`
- **Estado**: `[x]` hecho (2026-12-07, archivado en `openspec/changes/archive/2026-12-07-c-22-mobile-nutricion-objetivos-metas/`). Cuestionario de 3 pasos y "Tus metas" editable, metas distintas entreno/descanso, RPC `guardar_metas_nutricionales`. Probado en el teléfono por el usuario el 2026-12-07.
- **Scope**:
  - Cuestionario inicial (sexo, edad, altura, peso, actividad, objetivo) con cálculo de kcal y macros por Mifflin-St Jeor y reparto inicial; edición manual; metas distintas para días de entrenamiento y descanso (US-050).
  - "Otro / prefiero no decir" usa el promedio de ambas fórmulas (PA-08, resuelta; cálculo en `@app/shared`, C-03) y aviso de validación con nutricionista pendiente (PA-07).
  - Bloqueo del objetivo "bajar grasa" para menores salvo habilitación de un profesional de la salud (RN-NU-08; el tutor no puede habilitarlo). La habilitación la otorga el profesional desde su acceso (C-33); hasta entonces, un menor no puede elegir "bajar grasa". Solicitud del consentimiento `registro_nutricional` si falta.
  - Tests: cálculos contra casos de referencia, menor sin habilitación, día de entreno detectado por entrenamiento registrado.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-03`, `C-04`, `C-06`, `C-20`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-050
  - `knowledge-base/05_reglas_de_negocio.md` RN-NU-01 a RN-NU-03, RN-NU-08, RN-AU-04
  - `knowledge-base/09_decisiones_y_supuestos.md` SU-10, SU-11
  - `knowledge-base/10_preguntas_abiertas.md` PA-07, PA-08, PA-09

### [C-23] `mobile-nutricion-diario-registro`
- **Estado**: `[x]` hecho (2026-12-07, PR #43, archivado en `openspec/changes/archive/2026-12-07-c-23-mobile-nutricion-diario-registro/`). Favoritos, comidas guardadas, copias e historial se hicieron en C-53.
- **Scope** (acotado el 2026-12-07 por decisión del usuario; favoritos, comidas guardadas, copias e historial pasaron a C-53):
  - Diario del día: kcal consumidas y restantes, barras de P/C/G contra la meta del tipo de día, los 5 momentos fijos con sus ítems, otros días hacia atrás (US-051).
  - Carga manual por búsqueda sin acentos y por sinónimo, porciones caseras de a ½ o gramos, vista previa de macros, carga rápida de calorías y recientes (RN-NU-05, RN-NU-07).
  - Editar y borrar ítems con deshacer de 5 segundos; snapshot de valores calculado por la base (RN-NU-06).
  - Agua: vasos de 250 ml contra la meta de agua.
  - RPC `agregar_a_comida`, `buscar_alimentos` y `alimentos_recientes`; cálculos en `@app/shared` (`totalesDelDia`, `progresoContraMeta`, `vistaPreviaItem`).
  - Tests: pgTAP de las tres funciones, paridad de la vista previa con el trigger, un test de pantalla por escenario.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-21`, `C-22`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-051, US-052
  - `knowledge-base/07_flujos_principales.md` §Flujo 3
  - `knowledge-base/05_reglas_de_negocio.md` RN-NU-04 a RN-NU-07

### [C-24] `alimentos-recetas-personalizados`
- **Estado**: `[x]` hecho (2026-12-07, PR #45, archivado en `openspec/changes/archive/2026-12-07-c-24-alimentos-recetas-personalizados/`).
- **Scope** (decisiones del usuario del 2026-12-07):
  - Crear alimento personalizado: obligatorios nombre, porción de referencia, kcal, P, C, G; opcionales marca, fibra, azúcares, sodio; advertencia (no bloqueante) si kcal difiere más del 15 % de las macros (US-053, RN-AL-03, RN-AL-04). Se carga por porción (100 g por defecto) y la base lo guarda cada 100 g; valores fuera de límite no se guardan.
  - Recetas: ingredientes con gramos, cantidad de porciones y totales por porción (RN-AL-05). Se usan en el diario por porciones, de a ½.
  - Editar un alimento recalcula las recetas que lo usan; lo ya registrado en el diario no cambia. Dar de baja saca el alimento o la receta de la lista y la búsqueda.
  - Pantalla "Mis alimentos y recetas" desde Nutrición; crear también desde Agregar, donde las recetas propias salen primero.
  - RPC `guardar_alimento_personal`, `guardar_receta`, `buscar_recetas` y `agregar_a_comida` con receta; cálculos en `@app/shared` (`valoresPor100g`, `totalesDeReceta`, `vistaPreviaReceta`).
  - Tests: advertencia del 15 %, receta dividida por porciones, privacidad del alimento personal, recálculo de recetas, un test de pantalla por escenario.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-23`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-053
  - `knowledge-base/05_reglas_de_negocio.md` RN-AL-03 a RN-AL-05
  - `knowledge-base/04_modelo_de_datos.md` §alimento, §receta

### [C-25] `exportar-datos-borrar-cuenta`
- **Estado**: `[x]` hecho (2026-12-08, PR #47, archivado en `openspec/changes/archive/2026-12-08-c-25-exportar-datos-borrar-cuenta/`).
- **Scope** (decisiones del usuario del 2026-12-08):
  - Edge Function `exportar-mis-datos`: archivo JSON con todos los datos del titular en la cadena (identidad, consentimientos, entrenamiento, rutinas, récords, comentarios recibidos y nutrición), en el bucket privado `exportaciones`, con enlace firmado de 15 minutos y fotos firmadas; una exportación cada 5 minutos; `limpiar-exportaciones` (pg_cron cada hora) borra los archivos de más de 24 h (US-100, RN-PV-04).
  - Edge Function `borrar-mi-cuenta`, por cadena (DD-13): borra todo lo del titular en esa cadena, con sus fotos, **sin copias anonimizadas** (PA-15 resuelta); borra el usuario de Auth solo si no le quedan otras cadenas. Exige reingreso en los últimos 10 minutos y escribir "BORRAR", verificados en el servidor. El personal de la cadena (rol distinto de socio) y el superadmin no pueden borrar (US-101, Flujo 7).
  - UI en Perfil > Privacidad ("Tus datos"), con aviso de entrenamientos sin sincronizar, flujo de 3 pasos y limpieza del teléfono al terminar.
  - La baja de una cadena cliente por fin de contrato pasó a C-54.
  - Tests: pgTAP de cobertura (toda tabla con datos de una persona está contemplada), tests de las funciones por HTTP contra la Supabase local (`pnpm test:funciones`) y de la app por escenario.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-06`, `C-14`, `C-20`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-100, US-101
  - `knowledge-base/07_flujos_principales.md` §Flujo 7
  - `knowledge-base/05_reglas_de_negocio.md` RN-PV-04, RN-TE-02
  - `knowledge-base/10_preguntas_abiertas.md` IN-04, PA-15

### [C-26] `hardening-release-mvp`
- **Estado**: `[x]` hecho (2026-12-09, archivado en `openspec/changes/archive/2026-12-09-c-26-hardening-release-mvp/`). Matriz pgTAP de acceso y de Storage, limpieza de fotos huérfanas, Sentry apagado sin DSN, e2e con Playwright en CI, `eas.json`, `deploy.yml` y runbooks en `docs/lanzamiento/`. Lo que necesita cuentas (Supabase Cloud, Vercel, Sentry, tiendas) y la firma del checklist pasa a C-49.
- **Scope**:
  - Matriz completa de pruebas pgTAP de RLS (cada tabla por cada rol y entre gimnasios), pruebas de humo e2e (alta por invitación, sesión offline, comida manual, export, borrado).
  - Builds EAS (iOS y Android), configuración de tiendas, Sentry/observabilidad y pipelines de despliegue de Supabase y web; entornos staging y producción con secretos solo en Supabase/Vercel.
  - Revisión de seguridad (checklist de `08_arquitectura_propuesta.md` §Seguridad), cifrado en reposo (decisión PA-10) y revisión del aviso de salud (RN-PV-06).
  - Verificación visual contra mockups aprobados de todos los changes de F1.
  - Job de limpieza de fotos huérfanas del bucket `ejercicios-media` (subidas y nunca guardadas, o que dejó de usar todo ejercicio no borrado), anotado en C-11 D6.
  - Tests: suite completa verde en CI; checklist de lanzamiento firmado por humano.
- **Dependencias**: `C-08`, `C-10`, `C-18`, `C-19`, `C-24`, `C-25`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/08_arquitectura_propuesta.md` §Seguridad, §Variables de entorno
  - `knowledge-base/01_vision_y_objetivos.md` §Alcance v1.0, §Métricas de éxito
  - `knowledge-base/10_preguntas_abiertas.md` PA-10, PA-13

---

## FASE 4 — IA de fotos, compartir con profesionales y cuerpo (Fase 2 del producto)

> Las ramas son independientes: IA (C-27 a C-30), compartir (C-31 a C-33) y medidas (C-34).

### [C-27] `db-ia-analisis-fotos-bucket`
- **Estado**: `[x]` hecho (2026-12-14; fotos de comida y análisis con costo por análisis, bucket privado `fotos-comida`, cuota de 3 por socio, cadena y día solo con IA encendida)
- **Scope**:
  - Migración 006: `foto_comida`, `analisis_ia` (estado, modelo, `respuesta_json`, intentos, costo, `creado_en`), bucket privado `fotos-comida` con rutas `usuario_id/...` y URLs firmadas <= 10 min.
  - RLS y políticas de Storage: solo el titular; nunca admin ni superadmin; acceso condicionado a `fotos_ia` y `registro_nutricional`.
  - Cuota diaria por socio: tope fijo `ANALISIS_IA_POR_SOCIO_DIA` (3, en `packages/shared`) y solo si `gimnasio.ia_habilitada` (C-44; `limite_ia_diario` y el plan ya no intervienen).
  - Tests pgTAP y de Storage: acceso cruzado, URL vencida, retiro de consentimiento.
- **Dependencias**: `C-20`, `C-21`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/04_modelo_de_datos.md` §foto_comida, §analisis_ia, §plan
  - `knowledge-base/05_reglas_de_negocio.md` RN-IA-01, RN-IA-08, RN-PV-02, RN-PV-03
  - `knowledge-base/08_arquitectura_propuesta.md` §Seguridad (buckets)

### [C-28] `edge-analizar-foto-ia`
- **Estado**: `[x]` hecho (2026-12-14; `analizar-foto` con cruce con la base propia y preguntas por ocultos, cola de reintentos con push al terminar, proveedores intercambiables y herramienta de benchmark; la corrida del benchmark pasa a C-28b)
- **Scope**:
  - Edge Function `analizar-foto(foto_id)`: verifica consentimiento y cuota, URL firmada corta, llamada al modelo de visión con prompt y esquema JSON, validación y un reintento con prompt de corrección si el JSON es inválido (RN-IA-03).
  - Cruce con la base propia: con coincidencia se usan los valores de la base, sin coincidencia se marcan los del modelo (RN-IA-04); preguntas obligatorias por aceite, salsas, aderezos y bebidas (RN-IA-06).
  - Cola de reintentos con backoff, máximo 3, y push al terminar (RN-IA-09).
  - Proveedor detrás de `VISION_PROVIDER`/`VISION_MODEL` y herramienta de benchmark (`pnpm tools:benchmark-vision`); la corrida y el cierre de PA-05 pasan a C-28b.
  - Tests: JSON inválido, timeout, cuota agotada, foto sin comida, imagen comprimida <= 1024 px.
- **Dependencias**: `C-27`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/07_flujos_principales.md` §Flujo 4
  - `knowledge-base/05_reglas_de_negocio.md` §IA de fotos (RN-IA-01 a RN-IA-09)
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-08, SU-12
  - `knowledge-base/10_preguntas_abiertas.md` PA-05

### [C-28b] `benchmark-vision-pa05`
- **Estado**: `[ ]` pendiente
- **Scope**:
  - Pesar, fotografiar y cargar en `docs/benchmark-vision/manifiesto.csv` los 10 platos argentinos y las 2 fotos sin comida (lista en el design de C-28, D11).
  - `pnpm tools:benchmark-vision nutrition5k` y `correr` con los 4 modelos candidatos; guardar `informe-AAAA-MM-DD.md`.
  - Con el informe: fijar `VISION_PROVIDER`/`VISION_MODEL` en `.env.example` y en los secretos de producción, cerrar PA-05 y SU-12 y actualizar la estimación de costo por foto.
- **Dependencias**: `C-28`
- **Governance**: MEDIO (trabajo manual del equipo; necesita claves de los proveedores)
- **Leer antes**:
  - `docs/benchmark-vision/README.md`
  - `openspec/changes/archive/2026-12-14-c-28-edge-analizar-foto-ia/design.md` D11
  - `knowledge-base/10_preguntas_abiertas.md` PA-05

### [C-29] `mobile-foto-plato-ia-confirmacion`
- **Estado**: `[x]` hecho (2026-12-14; foto del plato desde "Agregar" con cuota y consentimiento, vista previa, resultado editable con preguntas por ocultos, "Fotos por revisar" y confirmación antes de guardar; falta la prueba manual en el teléfono)
- **Scope**:
  - Captura o selección de foto, compresión (lado mayor <= 1024 px, JPEG ~0,7), asignación a una comida (US-060, RN-IA-02).
  - Vista previa antes de analizar (pedido del usuario, 2026-12-14): después de sacar o elegir la foto, el socio elige "Usar esta foto" o "Sacar otra". Recién al elegir usarla se registra, se sube y se pide el análisis; descartarla no sube nada ni consume cuota.
  - Pantalla de resultado con lista editable (gramos y macros), aviso corto de estimación, preguntas por lo invisible; guardar solo tras confirmar, con `origen = ia` y foto vinculada (RN-IA-05, RN-IA-07).
  - Estados: cuota agotada con acceso a carga manual, reintentando, sin alimentos detectados.
  - Pedido del consentimiento `fotos_ia` antes del primer análisis.
  - Tests: nada se guarda sin confirmar, edición de gramos recalcula macros.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-23`, `C-28`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-060
  - `knowledge-base/07_flujos_principales.md` §Flujo 4
  - `knowledge-base/05_reglas_de_negocio.md` RN-IA-02, RN-IA-05 a RN-IA-08

### [C-30] `galeria-mis-comidas`
- **Estado**: `[x]` hecho (2026-12-14, PR #86)
- **Scope**:
  - Grilla por día con fecha, hora, comida, alimentos, kcal, macros y nota; filtros por rango de fechas y por comida (US-061); fotos servidas con URL firmada.
  - Tests: filtros combinados, comida sin foto, URL firmada renovada.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-23`, `C-27`
- **Governance**: BAJO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-061
  - `knowledge-base/05_reglas_de_negocio.md` RN-PV-03
  - `knowledge-base/04_modelo_de_datos.md` §foto_comida

### [C-31] `compartir-enlace-solo-lectura`
- **Estado**: `[x]` hecho (2026-12-14, PR #92, archivado en `openspec/changes/archive/2026-12-14-c-31-compartir-enlace-solo-lectura/`). Probado en teléfono (2026-12-14). Difiere del scope: `desde`/`hasta`/`secciones` en columnas en lugar de `alcance` jsonb. Pendiente (C-49): `EXPO_PUBLIC_SITIO_URL` en EAS, revisión legal de la política de privacidad nueva y comprobar que WhatsApp convierta el enlace en clicable con el dominio real (con la IP local llega como texto).
- **Scope**:
  - Migración 007: `enlace_compartido` (solo `token_hash` SHA-256, `alcance` jsonb, `vence_en` de 7, 15 o 30 días, `revocado_en`, `accesos`) y RPC `crear_enlace_compartido` con token de 32 bytes aleatorios.
  - Web `/compartido/[token]` en Next.js: valida hash, vencimiento y revocación en el servidor y renderiza solo el alcance concedido, sin cuenta; rate limit en la verificación; el enlace es siempre solo lectura (IN-01).
  - Móvil: elegir rango y secciones (comidas, fotos, peso, entrenamientos), crear, copiar/compartir por WhatsApp o email y revocar; respeta consentimiento `compartir_profesional`.
  - Las fotos de progreso nunca entran en el alcance (RN-PR-06).
  - Tests: token adivinado, enlace vencido o revocado deja de funcionar en la siguiente solicitud, alcance no excede lo concedido.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-06`, `C-20`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/07_flujos_principales.md` §Flujo 5
  - `knowledge-base/05_reglas_de_negocio.md` RN-CO-01 a RN-CO-04, RN-PR-06
  - `knowledge-base/04_modelo_de_datos.md` §enlace_compartido
  - `knowledge-base/10_preguntas_abiertas.md` IN-01

### [C-32] `informe-pdf-nutricion-entrenamiento`
- **Estado**: `[x]` hecho (2026-12-15, PR #94, archivado en `openspec/changes/archive/2026-12-15-c-32-informe-pdf-nutricion-entrenamiento/`). Difiere del scope original: el PDF no se guarda en el servidor y hay un tope de 20 MB de fotos además de las 60. Probado en teléfono (2026-12-15). Pendiente (C-49): revisión legal de la política de privacidad nueva.
- **Scope**:
  - Edge Function `generar-informe`: PDF para un rango de fechas con fotos de platos, detalle de comidas, totales diarios, promedios semanales, peso corporal y resumen de entrenamientos (RN-CO-05).
  - El PDF vuelve en la respuesta, sin copia en el servidor (la app lo comparte y lo borra de la caché); respeta el alcance y los consentimientos. Hasta 92 días, 60 fotos y 5 informes por hora.
  - UI móvil para generar y compartir el PDF (US-062).
  - Tests: PDF contiene solo el rango pedido, sin copia guardada, sin datos si falta consentimiento.
  - **Visual: SI** — requiere mockup aprobado antes de `apply` (plantilla del PDF y pantalla de generación).
- **Dependencias**: `C-31`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/07_flujos_principales.md` §Flujo 5
  - `knowledge-base/05_reglas_de_negocio.md` RN-CO-05, RN-PV-03
  - `knowledge-base/06_funcionalidades.md` US-062

### [C-33] `invitar-profesional-externo`
- **Estado**: `[x]` hecho (2026-12-15, PR #99, archivado en `openspec/changes/archive/2026-12-15-c-33-invitar-profesional-externo/`). Difiere del scope original: el profesional entra a `/profesional` con un código de 6 dígitos por email, sin contraseña (el servidor crea la identidad); invitación de un solo uso y 7 días; accesos de 30, 90 o 180 días; máximo 3 por socio; puede ver también medidas y fotos de progreso si el socio lo comparte (corrige RN-PR-06/C-34; nunca fotos de progreso de menores). Avisa al socio (bandeja y push) cuando cambia sus metas. e2e Playwright y comparación visual de la web hechos. Pendiente: prueba en teléfono de las pantallas móviles y, en Supabase Cloud, poner `{{ .Token }}` en la plantilla «Magic link» del Auth. Pendiente (C-49): revisión legal de la política de privacidad nueva.
- **Scope**:
  - Migración 008: `acceso_profesional` (`alcance`, `puede_editar_metas`, `vence_en`, `revocado_en`), membresía `profesional` y políticas RLS de lectura condicionadas a consentimiento vigente (RN-CO-06).
  - Edición de `meta_nutricional` solo si el socio activó `puede_editar_metas` (IN-01), con `origen = profesional` y `editada_por`.
  - Flujo de invitación por email, aceptación y revocación; vista online del diario para el profesional.
  - Tests pgTAP: profesional no ve nada fuera del alcance ni vencido, retiro del consentimiento corta el acceso, sin `puede_editar_metas` no edita.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-31`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/05_reglas_de_negocio.md` RN-CO-01, RN-CO-03, RN-CO-06, RN-NU-03
  - `knowledge-base/03_actores_y_roles.md` §RBAC (Profesional externo)
  - `knowledge-base/10_preguntas_abiertas.md` IN-01
  - `knowledge-base/07_flujos_principales.md` §Flujo 5 (opción invitar)

### [C-34] `medidas-corporales-fotos-progreso`
- **Estado**: `[x]` hecho (2026-12-15, archivado en `openspec/changes/archive/2026-12-15-c-34-medidas-corporales-fotos-progreso/`)
- **Scope**:
  - Migración 009: `medida_corporal`, `foto_progreso`; bucket privado `fotos-progreso`, siempre privadas y fuera de cualquier alcance compartido (RN-PR-06).
  - Carga de peso, % grasa y perímetros con fecha, gráfico de evolución, y fotos de progreso privadas (US-043).
  - Consentimiento propio `medidas_corporales`; las medidas y fotos las ve solo el socio (PA-03: ni el entrenador ni el profesional las ven).
  - Zonas propias (perímetro o pliegue), hasta 3 fotos por fecha con pose, comparar fechas; solo con conexión.
  - Tests pgTAP: nadie más que el titular accede a las fotos, medidas ajenas bloqueadas.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-18`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-043
  - `knowledge-base/05_reglas_de_negocio.md` RN-PR-06
  - `knowledge-base/04_modelo_de_datos.md` §medida_corporal, §foto_progreso
  - `knowledge-base/10_preguntas_abiertas.md` PA-03

---

## FASE 5 — Panel web del gimnasio (Fase 3 del producto)

> C-35 abre el panel; después se abre un FORK con seis changes paralelos.

### [C-35] `web-panel-shell-roles`
- **Estado**: `[x]` hecho (2026-12-09, archivado en `openspec/changes/archive/2026-12-09-c-35-web-panel-shell-roles/`)
- **Scope**:
  - Layout de `apps/web/(panel)` para admin y entrenador y `(plataforma)` para superadmin; navegación por rol, guardas en middleware y en cada Server Action según la matriz RBAC.
  - Selector de gimnasio activo (SU-01), theming con la marca del gimnasio, componentes base de tablas, formularios y estados vacíos del design system.
  - Tests: acceso por rol, redirecciones sin sesión, admin de otro gimnasio no entra.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-02`, `C-05`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/03_actores_y_roles.md` §RBAC, §Rutas públicas
  - `knowledge-base/08_arquitectura_propuesta.md` §Estructura (apps/web)
  - `design-system/README.md`

### [C-36] `panel-socios-entrenadores-invitaciones`
- **Estado**: `[x]` hecho (2026-12-09, archivado en `openspec/changes/archive/2026-12-09-c-36-panel-socios-entrenadores-invitaciones/`)
- **Scope**:
  - Gestión de socios: listado, alta por email, enlace o QR, baja (membresía `baja`) (US-070).
  - Alta masiva desde el panel para Jefe de Administradores y admins de sede, con el mismo flujo de C-08 (CSV, invitación individual por email, avance y reenvío), más el código de mostrador de C-07 abierto también desde el panel (RN-AU-06, RN-AU-07). Sin QR fijo por sede (decisión del usuario, 2026-12-09).
  - Gestión de sedes (Jefe de Administradores), de admins de sede y de entrenadores por sede (US-071, DD-12). El entrenador ve a los socios de sus sedes con consentimiento; ya no hay `asignacion_entrenador`. Invitan el jefe y los admins de sede; los entrenadores no (RN-AU-05).
  - Tests: admin solo ve su gimnasio, baja conserva datos personales (RN-TE-02), no se exponen datos de alimentación (RN-GI-04).
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-07`, `C-35`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-070, US-071
  - `knowledge-base/03_actores_y_roles.md` §RBAC (Membresías, Invitaciones)
  - `knowledge-base/10_preguntas_abiertas.md` PA-14

### [C-37] `panel-marca-blanca`
- **Estado**: `[x]` hecho (2026-12-10, archivado en `openspec/changes/archive/2026-12-10-c-37-panel-marca-blanca/`)
- **Scope**:
  - Edición de nombre de la app, logo (Storage), color primario y de acento por el admin (US-072); validación de contraste accesible.
  - La app móvil consume el color vía tokens en runtime (C-04, C-51) y se refresca al cambiar. El nombre de la app, el ícono y el splash quedan fijos en el build de cada cliente (DD-13): cambiarlos requiere publicar una versión nueva.
  - Tests: contraste mínimo, logo con tipo y tamaño permitidos, solo el admin del propio gimnasio edita.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-04`, `C-35`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-072
  - `knowledge-base/05_reglas_de_negocio.md` RN-TE-03
  - `knowledge-base/04_modelo_de_datos.md` §gimnasio

### [C-38] `panel-biblioteca-maquinas-qr`
- **Estado**: `[x]` hecho (2026-12-10, archivado en `openspec/changes/archive/2026-12-10-c-38-panel-biblioteca-maquinas-qr/`)
- **Scope**:
  - Panel: CRUD de ejercicios del gimnasio.
  - **Módulo opcional de QR** (RN-EJ-09), visible solo si `gimnasio.modulo_qr_maquinas`:
    - inventario de máquinas por sede, con foto, ubicación y `codigo_qr`;
    - asociación máquina–ejercicios;
    - QR imprimible (US-073);
    - el superadmin activa o desactiva el módulo por cadena.
  - Móvil (solo con el módulo activo): escaneo del QR de la máquina, que muestra sus ejercicios y el último registro del socio en cada uno, con acceso directo a iniciar el entreno (RN-EJ-08), y suma la sede a las habituales.
  - Tests: QR de otra cadena rechazado; último registro correcto por ejercicio; con el módulo apagado, panel y app no exponen máquinas y la RPC de escaneo responde que el módulo no está habilitado.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-11`, `C-35`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-073
  - `knowledge-base/05_reglas_de_negocio.md` RN-EJ-05, RN-EJ-08
  - `knowledge-base/04_modelo_de_datos.md` §maquina, §maquina_ejercicio

### [C-39] `panel-plantillas-asignacion-rutinas`
- **Estado**: `[x]` hecho (2026-12-11, archivado en `openspec/changes/archive/2026-12-11-c-39-panel-plantillas-asignacion-rutinas/`)
- **Scope**:
  - Panel: plantillas de rutina del gimnasio y del entrenador (CRUD) y asignación a socios, que aparecen en "Mis rutinas" con etiqueta del entrenador (US-074, US-022 parte F3, IN-05).
  - La RPC de asignar desde el panel va acá. C-12 dejó la tabla `asignacion_rutina`, sus permisos y el trigger de coherencia. Para asignar una plantilla, la RPC crea una rutina para asignar (no plantilla) y la asigna (C-12, design D7).
  - Tests: asignar solo a socios del propio gimnasio y asignados, el socio no edita el original.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-12`, `C-35`, `C-36`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-022, US-074
  - `knowledge-base/05_reglas_de_negocio.md` RN-RU-03, RN-RU-04
  - `knowledge-base/10_preguntas_abiertas.md` IN-05

### [C-40] `entrenador-vista-comentarios`
- **Estado**: `[x]` hecho (2026-12-11, PR #63, archivado en `openspec/changes/archive/2026-12-11-c-40-entrenador-vista-comentarios/`)
- **Scope**:
  - Vista del entrenador: progreso de socios asignados que dieron `compartir_entrenador`, solo entrenamientos con `visible_entrenador`; ~~medidas solo si el consentimiento las incluye~~ sin medidas, fotos ni nutrición (PA-03 resuelta; US-078, IN-02).
  - Comentarios del entrenador sobre entrenamientos (`comentario`) con aviso al socio dentro de la app (tarjeta en Inicio, pantalla de comentarios, no leídos en `comentario_lectura`); el push llega en C-43.
  - RLS final del entrenador sobre `entrenamiento`, `serie_registrada`, `medida_corporal`; corte inmediato al retirar el consentimiento (RN-CO-03).
  - Tests pgTAP: entrenador no asignado, sin consentimiento o con entreno no visible no ve nada; nunca ve nutrición.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-06`, `C-14`, `C-36`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-078
  - `knowledge-base/03_actores_y_roles.md` §RBAC (Entrenamientos, Comentarios)
  - `knowledge-base/05_reglas_de_negocio.md` RN-CO-03, RN-EN-10
  - `knowledge-base/10_preguntas_abiertas.md` IN-02, PA-03

### [C-41] `desafios-ranking-logros`
- **Estado**: `[x]` hecho (2026-12-12, PR #65, archivado en `openspec/changes/archive/2026-12-12-c-41-desafios-ranking-logros/`)
- **Scope**:
  - Migración: `desafio`, `participacion_desafio` (alias público), `logro`, `logro_usuario` con catálogo (`primer_entrenamiento`, `sesiones_50`, `nuevo_record`, ...).
  - Panel: crear desafíos mensuales (cantidad de entrenamientos, volumen de ejercicio, racha) con ranking opcional que muestra solo el alias elegido (US-075, RN-GI-03); móvil: ver y participar.
  - Otorgamiento automático de logros por hitos (US-080, RN-MO-01).
  - Tests: ranking sin datos personales, desafío de otro gimnasio no visible.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-14`, `C-35`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-075, US-080
  - `knowledge-base/05_reglas_de_negocio.md` RN-GI-03, RN-MO-01
  - `knowledge-base/04_modelo_de_datos.md` §desafio, §logro

### [C-42] `metricas-socios-en-riesgo`
- **Estado**: `[x]` hecho (2026-12-12, PR #67, archivado en `openspec/changes/archive/2026-12-12-c-42-metricas-socios-en-riesgo/`)
- **Scope**:
  - RPC `security definer` que devuelven solo agregados: socios activos por semana, entrenamientos totales, horarios pico y retención a 30/60/90 días (US-077, RN-GI-02).
  - Socios en riesgo calculados en el momento, sin pg_cron (membresía activa sin entrenar en N días, default 10, configurable por gimnasio), con la fecha del último entrenamiento y sin datos de nutrición (RN-GI-01, RN-GI-04, Flujo 6).
  - Dashboard del panel con gráficos y lista de socios en riesgo; política de privacidad actualizada con lo que ve la administración.
  - Tests: ninguna RPC devuelve filas de nutrición ni de un gimnasio ajeno, umbral configurable.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-14`, `C-35`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-077
  - `knowledge-base/07_flujos_principales.md` §Flujo 6
  - `knowledge-base/05_reglas_de_negocio.md` RN-GI-01, RN-GI-02, RN-GI-04
  - `knowledge-base/01_vision_y_objetivos.md` §Métricas de éxito

### [C-43] `push-avisos-recordatorios-resumen`
- **Estado**: `[x]` hecho (2026-12-13, PR #69, archivado en `openspec/changes/archive/2026-12-13-c-43-push-avisos-recordatorios-resumen/`)
- **Scope**:
  - Migración: `aviso`, `notificacion`, `dispositivo_push`; registro de token Expo en el móvil y preferencias de notificación por socio.
  - Edge Function `enviar-push` (Expo) respetando preferencias (RN-GI-05); avisos segmentados desde el panel, incluyendo el segmento de socios en riesgo (US-076).
  - Recordatorios configurables de entrenar y registrar comidas (US-081); resumen semanal de los lunes 9:00 hora del gimnasio con entrenamientos, volumen y promedio de kcal y proteínas contra la meta, calculado solo para el propio socio (US-082, RN-MO-02, Flujo 8).
  - Tests: respeta opt-out, zona horaria del gimnasio, el admin nunca ve los promedios nutricionales individuales.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-20`, `C-35`, `C-36`, `C-42`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-076, US-081, US-082
  - `knowledge-base/07_flujos_principales.md` §Flujo 8
  - `knowledge-base/05_reglas_de_negocio.md` RN-GI-05, RN-MO-02
  - `knowledge-base/09_decisiones_y_supuestos.md` SU-13

### [C-44] `superadmin-plataforma-ui`
- **Estado**: `[x]` hecho (2026-12-13; sin planes seleccionables ni límite de socios: IA por cadena con interruptor y tope fijo de 3 fotos por socio y día; PA-18 resuelta)
- **Scope**:
  - Sección `(plataforma)` completa: alta, baja y suspensión de gimnasios con interfaz, planes y límites (`max_socios`, análisis IA por socio y día), reemplazando el flujo mínimo de C-08 (US-090).
  - ABM de la base global de ejercicios y alimentos (US-091), con auditoría de consentimientos solo lectura.
  - Tests: solo superadmin, un gimnasio `suspendido` queda en solo lectura sin borrar datos (RN-TE-04).
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-09`, `C-20`, `C-35`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-090, US-091
  - `knowledge-base/03_actores_y_roles.md` §RBAC (Planes, Alimentos globales)
  - `knowledge-base/05_reglas_de_negocio.md` RN-TE-04
  - `knowledge-base/10_preguntas_abiertas.md` PA-18

---

## FASE 6 — Integraciones, cobro y salida a producción (Fase 4 del producto)

### [C-45] `codigo-barras-open-food-facts`
- **Estado**: `[x]` hecho (2026-12-15, PR #102, archivado en `openspec/changes/archive/2026-12-15-c-45-codigo-barras-open-food-facts/`). Difiere del scope original: la base propia y la global se miran primero (RPC `buscar_por_codigo_barras`) y la Edge Function `buscar-codigo-barras` consulta Open Food Facts solo si no está; el producto completo se guarda como global `open_food_facts` sin verificar y el incompleto o inexistente abre «Crear alimento» con el código (alimento propio con código único por socio). Tope de 30 consultas cada 10 minutos por socio, métricas anónimas y lista de códigos cargados por 3 socios o más para la superadmin. Leer la tabla con IA queda para un change aparte, después de C-28b
- **Scope**:
  - Lector de código de barras en el registro de comida; consulta a Open Food Facts con caché en `alimento` (`fuente = open_food_facts`, `codigo_barras`) (US-110).
  - Alimento no encontrado deriva a la carga de alimento personalizado (C-24); atribución de la fuente según licencia.
  - Tests: código válido e inválido, producto sin macros completas, caché evita llamadas repetidas.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-23`
- **Governance**: MEDIO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-110
  - `knowledge-base/04_modelo_de_datos.md` §alimento
  - `knowledge-base/05_reglas_de_negocio.md` RN-AL-02

### [C-46] `funciones-sociales`
- **Estado**: `[x]` hecho (2026-12-15, PR #104, archivado en `openspec/changes/archive/2026-12-15-c-46-funciones-sociales/`). Opt-in `perfil_social` por cadena; alias propio; seguir sin aprobación, quitar seguidores y bloquear; se comparten logros y entrenamientos como una vista fija armada por el servidor, sin texto libre, reacciones ni avisos. Los menores necesitan la autorización del tutor. Desactivar borra todo lo social. Solo con conexión
- **Scope**:
  - Funciones sociales opcionales, solo dentro del mismo gimnasio y privadas por defecto (US-111, RN-MO-03, RN-GL-02): perfil social con alias, seguir a otros socios y compartir logros o entrenamientos de forma explícita.
  - RLS por gimnasio y por opt-in; nada de nutrición ni fotos entra en lo social.
  - Tests: usuario sin opt-in es invisible, no hay visibilidad entre gimnasios.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-41`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-111
  - `knowledge-base/05_reglas_de_negocio.md` RN-MO-03, RN-GL-02, RN-TE-01

### [C-47] `apple-salud-health-connect`
- **Estado**: `descartado` (2026-12-16, decisión del usuario): el beneficio para el socio es chico frente al costo (librerías nativas, Android 8 como mínimo, trámites de datos de salud en las tiendas por cadena y política de privacidad nueva). No se implementó nada ni frena C-49. La propuesta y los mockups, sin aprobar, quedan en `openspec/changes/archive/2026-12-16-c-47-apple-salud-health-connect/`
- **Scope**:
  - Integración con Apple Salud y Google Health Connect (US-112): lectura de peso y de pasos/actividad con permiso explícito y sincronización hacia `medida_corporal` (peso) y métricas del día.
  - Dev build de Expo con módulos nativos y config plugin; permisos y textos de privacidad en español para las tiendas.
  - Consentimiento nuevo registrado en `consentimiento` y retiro que corta la lectura.
  - Tests: permiso denegado, duplicados evitados por UUID de origen, sin datos de salud en logs.
- **Dependencias**: `C-15`, `C-34`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-112
  - `knowledge-base/05_reglas_de_negocio.md` RN-PV-01, RN-CO-02
  - `knowledge-base/01_vision_y_objetivos.md` §Fuera de alcance (wearables)

### [C-48] `facturacion-suscripciones-gimnasios`
- **Estado**: `postergado` para después del lanzamiento (2026-12-16, decisión del usuario). Mientras tanto se cobra con factura manual, por fuera de la app, y el superadmin suspende o reactiva la cadena desde la plataforma (C-44). No frena C-49. Al retomarlo, resolver PA-12 y revisar el scope: C-44 eliminó los planes seleccionables y sus límites (PA-18)
- **Scope**:
  - Cobro de suscripciones a gimnasios (US-092): pasarela a definir (PA-12: Mercado Pago, Stripe o factura manual) detrás de una capa de abstracción de pagos; webhooks idempotentes con verificación de firma.
  - Estados de suscripción vinculados a `gimnasio.estado` (activo, suspendido, baja) y a los límites del `plan`; avisos de mora; pantalla de plan y facturas para el admin y administración para el superadmin.
  - Facturación electrónica ARCA según decisión de negocio; secretos `PAYMENTS_*` solo en servidor.
  - Suspensión por falta de pago deja a los socios en solo lectura con exportación (SU-05, PA-13).
  - Tests: webhook duplicado, firma inválida, transición de estados, reintento de cobro.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-44`
- **Governance**: CRITICO
- **Leer antes**:
  - `knowledge-base/06_funcionalidades.md` US-092
  - `knowledge-base/05_reglas_de_negocio.md` RN-TE-04
  - `knowledge-base/08_arquitectura_propuesta.md` §Variables de entorno (`PAYMENTS_*`)
  - `knowledge-base/10_preguntas_abiertas.md` PA-12, PA-13, PA-18

### [C-49] `go-live-produccion`
- **Estado**: `[ ]` pendiente
- **Scope**:
  - Regresión completa (pgTAP de RLS de todas las tablas nuevas de F2 a F4, e2e de las rutas críticas) y verificación visual contra todos los mockups aprobados.
  - Carga de contenido de producción: biblioteca de ejercicios y plantillas generales con `pnpm tools:importar-ejercicios cargar` (C-10; sin imágenes, PA-04), con las instrucciones revisadas antes por un entrenador; base de alimentos con licencia confirmada (PA-16), monitoreo, alertas, backups y plan de restauración de Supabase.
  - Publicación en tiendas **por cliente** (DD-13): cuenta de empresa de cada gimnasio en Apple y Google (D-U-N-S), perfiles de EAS Build/Submit por cliente y canales de EAS Update por cliente; dominio y variables de producción, revisión legal final (Ley 25.326, menores, términos) y checklist de lanzamiento firmado por humano.
  - Recibe de C-26 (2026-12-09): crear Supabase Cloud staging y producción, Vercel, environments de GitHub y Sentry siguiendo `docs/lanzamiento/entornos.md`; primer despliegue con `deploy.yml` y build `preview`; firmar `docs/lanzamiento/checklist.md`. Decisiones abiertas en `docs/lanzamiento/revision-seguridad.md`: PA-10, lectura de perfiles del superadmin, override de `cross-spawn` y `Content-Security-Policy` del panel. Agregar a `.env.example` las variables de Sentry y de entorno.
- **Dependencias**: `C-26`, `C-29`, `C-30`, `C-32`, `C-33`, `C-34`, `C-37`, `C-38`, `C-39`, `C-40`, `C-43`, `C-45`, `C-46`
- **Governance**: ALTO
- **Leer antes**:
  - `knowledge-base/01_vision_y_objetivos.md` §Alcance v1.0, §Métricas de éxito
  - `knowledge-base/08_arquitectura_propuesta.md` §Seguridad
  - `knowledge-base/10_preguntas_abiertas.md` PA-04, PA-10, PA-16

### [C-54] `baja-cadena-cliente`
- **Estado**: `[x]` hecho (2026-12-16, PR #108, archivado en `openspec/changes/archive/2026-12-16-c-54-baja-cadena-cliente/`). Baja en solo lectura con aviso a los socios y plazo fijo de 30 días (reactivable); el gimnasio se lleva solo sus datos en un ZIP de CSV; vencido el plazo, borrado definitivo por tandas y reanudable, escribiendo el identificador. Queda la fila de la cadena como «borrada» y el registro de acciones. Privacidad versión 9. Separado de C-25 el 2026-12-08 (decisión del usuario).
- **Scope**:
  - Baja de una cadena cliente por fin de contrato: exportación de los datos de la cadena para el gimnasio y borrado de todo lo de esa cadena (socios, personal, catálogo propio, fotos y archivos) en el plazo acordado.
  - Reusa `borrar_datos_titular` y las Edge Functions de C-25 para los datos de cada persona; las personas sin otras cadenas se borran de Auth.
  - Pantalla de superadmin para iniciar y seguir la baja, con confirmación fuerte.
  - Tests: cadena dada de baja sin rastros en tablas ni buckets; otras cadenas intactas; personas de varias cadenas conservan su usuario.
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-25`, `C-08`
- **Governance**: CRITICO
- **Leer antes**:
  - `openspec/specs/datos-del-titular/spec.md` (después de archivar C-25)
  - `knowledge-base/03_actores_y_roles.md` §superadmin

### [C-50] `integracion-control-de-acceso`
- **Estado**: `[ ]` pendiente. Bloqueado hasta resolver PA-19 con cada cadena.
- **Scope**:
  - Edge Function de entrada para los eventos de ingreso del control de acceso de cada cadena (por ejemplo, el reconocimiento facial de LEVEL GYM): webhook con verificación de firma, idempotencia por `id_externo` y mapeo del identificador del proveedor (DNI, número de socio o email) a la membresía.
  - Tabla `ingreso_sede` con RLS (regla dura 1). Cada ingreso suma la sede a las sedes habituales del socio con origen `control_acceso` (RN-TE-08).
  - **Nunca se reciben ni guardan datos biométricos** (RN-TE-09).
  - Consentimiento del socio para vincular sus ingresos (se suma un tipo de consentimiento en C-06 o acá).
  - Métricas de C-42 (horarios pico, socios en riesgo) usando ingresos reales además de entrenamientos registrados.
  - Tests: firma inválida, evento duplicado, socio sin consentimiento (se descarta), socio desconocido, ingreso a una sede de otra cadena (rechazado).
- **Dependencias**: `C-02`, `C-06`, `C-42`
- **Governance**: CRITICO (integración externa con datos personales)
- **Leer antes**:
  - `knowledge-base/05_reglas_de_negocio.md` RN-TE-08, RN-TE-09
  - `knowledge-base/09_decisiones_y_supuestos.md` DD-12
  - `knowledge-base/10_preguntas_abiertas.md` PA-19

### [C-55] `nutricionista-de-cadena-dietas`
- **Estado**: `[x]` hecho (2026-12-16). Parte 1 (PR #115, archivada en `openspec/changes/archive/2026-12-16-c-55-nutricionista-de-cadena-dietas/`): rol, elegir nutricionista, dieta en el panel y en la app. Parte 2, C-55b (PR #116, archivada en `openspec/changes/archive/2026-12-16-c-55b-diario-medidas-deficit/`): cargar una comida de la dieta con un toque, compartir fotos, peso y medidas una por una, y «bajar grasa» en menores. Probadas en teléfono el 2026-12-16.
- **Scope**:
  - Los nutricionistas **de la cadena** (personal propio) pueden asignarle una dieta a un socio. No incluye a los profesionales externos que invita el socio (C-33).
  - Rol nuevo de personal `nutricionista` (amplía DD-12), con alta y baja desde el panel.
  - Panel: el nutricionista arma la dieta y la asigna. App: el socio la ve.
  - Los datos de alimentación siguen sin ser visibles para los administradores (regla dura 4).
  - **A definir antes de proponer**:
    - Qué es una dieta: metas de calorías y macros, un plan de comidas por día, o las dos.
    - Qué puede ver el nutricionista del socio (diario, medidas, fotos) y con qué consentimiento.
    - Si atiende por sede o a toda la cadena, y quién le da de alta.
    - Menores: si puede habilitar el déficit (RN-NU-08).
  - Actualizar `knowledge-base/` (roles, modelo de datos, reglas) y los textos de privacidad.
  - Tests pgTAP de acceso cruzado entre cadenas y entre roles (regla dura 1).
  - **Visual: SI** — requiere mockup aprobado antes de `apply`.
- **Dependencias**: `C-06`, `C-22`, `C-23`, `C-33`, `C-36`
- **Governance**: CRITICO (rol nuevo y acceso a datos de salud)
- **Leer antes**:
  - `knowledge-base/03_actores_y_roles.md`
  - `knowledge-base/05_reglas_de_negocio.md` RN-NU-08, RN-CO-03, RN-CO-06

---

### [C-56] `social-pestana`
- **Estado**: `[x]` hecho (2026-12-21, PR #120, archivado en `openspec/changes/archive/2026-12-21-c-56-social-pestana/`; mockup aprobado con la opción B). Sin comparación visual en pantalla (tarea 4.2): se probó solo con tests. Social pasa de fila en Perfil a quinta pestaña de la barra inferior, siempre visible; «Entrenamiento» se muestra como «Entrenar» para que entren cinco etiquetas.
- **Dependencias**: `C-46`
- **Governance**: BAJO
- **Visual: SI** — mockup aprobado.

## Resumen

| Fase | Changes | Rango |
|------|---------|-------|
| 1 — Fundaciones, tenencia, identidad y consentimientos | 10 | C-01 a C-08, C-51 y C-52 |
| 2 — Ejercicios, rutinas y entrenamiento en vivo | 11 | C-09 a C-19 |
| 3 — Nutrición, privacidad del titular y cierre del MVP | 8 | C-20 a C-26 y C-53 |
| 4 — IA de fotos, compartir y cuerpo | 8 | C-27 a C-34 |
| 5 — Panel web del gimnasio | 11 | C-35 a C-44 y C-55 |
| 6 — Integraciones, cobro y producción | 7 | C-45 a C-50 y C-54 |
| **Total** | **55** | |

Governance: CRITICO 16 (C-02, C-51, C-05, C-06, C-52, C-07, C-20, C-25, C-27, C-31, C-33, C-40, C-48, C-50, C-54, C-55), ALTO 18, MEDIO 17, BAJO 4. C-50 (integración con control de acceso) se agregó el 2026-11-30 y no bloquea el go-live (C-49). Changes con `Visual: SI`: 39 (requieren mockup aprobado antes de `apply`). C-52 (autorización del tutor) se separó de C-06 el 2026-12-01. C-51 (una app por cadena, DD-13) se agregó el 2026-11-30, entre C-04 y C-05. C-53 (favoritos, copias e historial de nutrición) se separó de C-23 el 2026-12-07. C-54 (baja de una cadena cliente) se separó de C-25 el 2026-12-08.

**Primer change recomendado**: `C-01` (`foundation-monorepo`). En paralelo, mientras corre C-01 a C-03, conviene preparar el mockup de `C-04` (primer change visual).
