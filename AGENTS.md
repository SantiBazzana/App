# App de Gimnasios — Instrucciones para Agentes

> Este archivo (y su copia `CLAUDE.md`) es lo PRIMERO que todo agente lee al entrar al repo.
> Generado a partir de `knowledge-base/` y `CHANGES.md`. No editar a mano sin re-sincronizar ambos archivos.

SaaS multi-gimnasio con marca blanca: los socios registran entrenamientos (offline-first) y comidas (manual y con foto analizada por IA) desde una app Expo propia de cada gimnasio (DD-13: un build por cadena, mismo código); los gimnasios gestionan socios, rutinas, desafíos y retención desde un panel Next.js. Todo sobre Supabase, con aislamiento por gimnasio mediante RLS. Nombre de la plataforma: provisorio (PA-17). Idioma de trabajo: español rioplatense.

---

## Stack Tecnológico

| Capa | Tecnologías | Notas |
|---|---|---|
| App móvil (socio) | React Native + Expo, Expo Router, TypeScript | EAS Build/Submit/Update |
| Almacenamiento local móvil | SQLite (`expo-sqlite`) + outbox de sincronización | Offline obligatorio en la sesión en vivo |
| Estado móvil | TanStack Query + Zustand | |
| Panel web | Next.js (App Router) + TypeScript | Admin, entrenador, superadmin, enlace compartido |
| Backend | Supabase: Postgres, Auth, Storage, RLS, Edge Functions (Deno), pg_cron | |
| Validación compartida | Zod en `packages/shared` | |
| Gráficos | Victory Native (móvil), Recharts (web) | |
| Push | Expo Notifications | |
| IA de visión | Modelo multimodal vía Edge Function (proveedor a definir, PA-05) | |
| Monorepo | pnpm workspaces + Turborepo | |
| Testing | Vitest, Jest + RNTL, Playwright, pgTAP | |
| Hosting | Supabase Cloud, Vercel, EAS | |

Detalle completo: [knowledge-base/02_descripcion_general.md](knowledge-base/02_descripcion_general.md)

---

## Base de Conocimiento

La fuente de verdad del dominio vive en `knowledge-base/`. **Leé el archivo relevante ANTES de implementar.**

| Archivo | Cuándo leerlo |
|---|---|
| [01_vision_y_objetivos.md](knowledge-base/01_vision_y_objetivos.md) | Propósito, alcance por fase |
| [02_descripcion_general.md](knowledge-base/02_descripcion_general.md) | Stack, arquitectura, integraciones, API |
| [03_actores_y_roles.md](knowledge-base/03_actores_y_roles.md) | Auth, RBAC, permisos, rutas públicas |
| [04_modelo_de_datos.md](knowledge-base/04_modelo_de_datos.md) | Entidades, ERD, migraciones, seed |
| [05_reglas_de_negocio.md](knowledge-base/05_reglas_de_negocio.md) | Reglas codificadas (RN-XX-NN) |
| [06_funcionalidades.md](knowledge-base/06_funcionalidades.md) | Historias de usuario por épica |
| [07_flujos_principales.md](knowledge-base/07_flujos_principales.md) | Flujos E2E (invitación, sesión offline, IA, compartir) |
| [08_arquitectura_propuesta.md](knowledge-base/08_arquitectura_propuesta.md) | Patrones, estructura, seguridad, env vars |
| [09_decisiones_y_supuestos.md](knowledge-base/09_decisiones_y_supuestos.md) | DD-XX y SU-XX |
| [10_preguntas_abiertas.md](knowledge-base/10_preguntas_abiertas.md) | ⚠️ Inconsistencias y preguntas a resolver ANTES de codear |

> ⚠️ Preguntas de prioridad **Alta** todavía abierta: PA-02 (B2C). PA-03 y PA-09 se resolvieron el 2026-12-01 y PA-04 el 2026-12-08 para el lanzamiento: sin imágenes de ejercicios (ver `10_preguntas_abiertas.md`). `CHANGES.md` trabaja con supuestos explícitos para ellas; confirmalas con el usuario antes del change que las toque.

Design system aprobado (rev. 1, política `system-and-mockups`): [design-system/README.md](design-system/README.md).

---

## Skills Disponibles

| Agente | Rol | Skills que carga |
|---|---|---|
| **Base de datos** | Migraciones, RLS, RPC, pg_cron, pgTAP | `supabase-postgres-best-practices`, `supabase`, `tdd` |
| **Backend / Edge** | Edge Functions, Auth, Storage, IA, PDF | `supabase`, `api-design-principles`, `tdd`, `vitest` |
| **Móvil** | Expo, Expo Router, offline, sesión en vivo | `vercel-react-native-skills`, `expo-router`, `expo-native-ui`, `vitest` |
| **Web** | Panel Next.js, enlace compartido | `vercel-react-best-practices`, `supabase` (SSR), `vitest` |
| **Dominio compartido** | `packages/shared` (cálculos, Zod) | `tdd`, `vitest` |
| **Diseño** | Mockups y UI | `emil-design-eng`, `design-taste-frontend-v1`, `expo-native-ui` |
| **Orquestación** | OpenSpec / SDD | `openspec-explore`, `openspec-propose`, `openspec-apply-change`, `openspec-update-change`, `openspec-sync-specs`, `openspec-archive-change` |

Cargá la skill correspondiente al contexto ANTES de escribir código.

> Los compact rules de cada skill los resuelve el orquestador desde `.atl/skill-registry.md` (generado por `skill-registry`; no versionado — no está en el repo). Esta tabla solo mapea skill→rol.

---

## Roadmap de Changes

El plan de implementación completo está en [CHANGES.md](CHANGES.md). Resumen:

- **Total**: 54 changes (C-01 a C-54) en 6 fases. Fases 1–3 = MVP del producto; 4 = IA y compartir; 5 = panel del gimnasio; 6 = integraciones, cobro y go-live.
- **Camino crítico** (12): `C-01 → C-03 → C-04 → C-51 → C-05 → C-11 → C-13 → C-16 → C-17 → C-18 → C-26 → C-49`.
- **Primer change**: `C-01` (foundation-monorepo).
- **Governance**: 15 changes CRÍTICOS (auth, RLS/tenencia, consentimientos, cobro) → solo análisis hasta aprobación humana. 38 changes visuales → mockup aprobado antes de `apply`.

**Antes de cualquier propuesta**: leé [CHANGES.md](CHANGES.md), identificá las dependencias del change y los archivos de "Leer antes".

---

## Reglas Duras

> Reglas **globales** ya definidas en el archivo global de instrucciones que carga el cliente activo (orquestador OPSX, governance por dominio, engram, flujo de diseño y mockups): el proyecto las **hereda**, no se repiten acá.

Reglas específicas de este proyecto, confirmadas por el usuario el 2026-11-24. Son contrato; romperlas es un defecto.

### Seguridad y datos
1. **NUNCA** crear una tabla sin RLS → activar RLS, escribir sus políticas y un test pgTAP que pruebe acceso cruzado entre gimnasios y entre roles.
2. **NUNCA** usar la service role key en la app móvil ni en código cliente de Next.js → solo en Edge Functions y en código de servidor.
3. **NUNCA** cambiar el esquema desde el dashboard de Supabase → todo cambio va en un archivo de `supabase/migrations/` versionado.
4. **NUNCA** exponer datos de alimentación al admin del gimnasio (ni agregados por socio) → el panel consume solo métricas agregadas de uso vía RPC.

### Código
5. **NUNCA** usar `any` → `unknown` + validación Zod; `strict` en todos los `tsconfig` del monorepo.
6. **NUNCA** duplicar cálculos de dominio (Epley, Mifflin-St Jeor, volumen, conversión de unidades, validación del 15 %) → viven en `packages/shared`, con tests.
   - **Excepción aprobada (C-14, 2026-12-02)**: la base recalcula kilos efectivos, volumen de serie, Epley y récords en SQL (`supabase/migrations/20261209120000_entrenamientos.sql`, sección 3) para que el servidor no confíe en el teléfono. La paridad la prueban los casos de `packages/shared/src/entrenamiento/casos-paridad.json`, que generan `supabase/tests/225_paridad_calculos.test.sql` (`pnpm --filter @app/shared paridad:generar`). Si cambiás una de esas fórmulas, cambiala en los dos lados y regenerá el test.
   - **Excepción aprobada (C-41, 2026-12-12)**: la mejor racha de semanas se calcula también en SQL (`privado.mejor_racha`, `supabase/migrations/20261229120000_desafios_logros.sql`) para desafíos y logros. La cubren `supabase/tests/525_desafios_progreso.test.sql` y `540_logros.test.sql`; si cambiás qué es una semana entrenada, cambialo también en `packages/shared`.
7. **NUNCA** guardar libras → se almacena en kg y metros; la conversión es solo de presentación.
8. **NUNCA** escribir lógica de dominio o RPC sin test primero → TDD con Vitest / pgTAP contra Supabase local real, sin mockear la base.

### Interfaz y contenido
9. **NUNCA** hardcodear colores, espaciados ni tipografías → usar los tokens de `design-system/` (la marca blanca depende de eso).
10. **NUNCA** dejar texto de UI hardcodeado ni en inglés → español rioplatense (voseo) desde el módulo de i18n.
11. **NUNCA** usar datos reales de personas, contraseñas reales ni claves en seeds o fixtures → solo datos ficticios.
12. **NUNCA** copiar textos, imágenes o marcas de Hevy, Cal AI o MacroFactor → tomar solo la lógica de uso.

### Git
13. **NUNCA** commitear ni pushear sin pedido explícito del usuario → dejar los cambios listos y avisar.
14. Mensajes en formato Conventional Commits, en español, con el ID del change como alcance: `feat(c-05): login con Google`.
15. **NUNCA** agregar líneas `Co-Authored-By` de IA en los commits.
16. **NUNCA** trabajar un change directo en `main` → rama `change/c-NN-nombre` por change.

---

## Flujo de Trabajo

```
1. Leer la KB relevante (knowledge-base/)            → entender el dominio
2. Identificar el change en CHANGES.md               → respetar dependencias y GATES
3. openspec status + openspec-propose C-NN-nombre    → proposal + design + specs + tasks
4. Si es visual: mockup en openspec/changes/<name>/mockups/ → aprobación del usuario
5. Rama change/c-NN-nombre + implementar las tasks   → cargando skills, respetando reglas duras
6. Verificar (tests + comparación con el mockup)     → openspec-archive-change + marcar [x] en CHANGES.md
```

Aplicar TODAS las reglas duras en cada paso. Ante conflicto entre la KB y este archivo, las reglas duras prevalecen.
