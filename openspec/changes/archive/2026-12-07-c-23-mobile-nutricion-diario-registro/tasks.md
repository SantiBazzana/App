# Tasks

> Governance MEDIO. Plan aprobado (2026-12-07, by user). Visual: no empezar las secciones 4 y 5 hasta que el mockup esté aprobado.

## 1. Base (TDD con pgTAP)

- [x] 1.1 Tests pgTAP en rojo: `agregar_a_comida` (crea o reusa la comida, carga rápida, por porción y por gramos, sin consentimiento, otra cadena), `buscar_alimentos` (sin acentos, sinónimo, orden, baja, personal ajeno, texto corto) y `alimentos_recientes` (orden, sin repetir, última cantidad, comidas borradas)
- [x] 1.2 Migración hasta verde; `pnpm test:db` completo y `pnpm db:types`

## 2. Dominio compartido (TDD con Vitest)

- [x] 2.1 `totalesDelDia`, `progresoContraMeta` y `vistaPreviaItem`, con test de paridad contra el cálculo del trigger de C-20

## 3. Mockup

- [x] 3.1 Mockup del diario (con comidas, vacío, otro día, sin conexión), Agregar, Detalle del alimento, Carga rápida, editar y deshacer, y Agua, a 390 × 844 y 1440 × 900 con capturas en `mockups/previews/`; registrar la aprobación del usuario en `design.md`

## 4. App (después del mockup aprobado)

- [x] 4.1 Servicio y estado del diario (TanStack Query) con tests
- [x] 4.2 Pantallas según el mockup, con tests de cada escenario de `diario-de-comidas`
- [x] 4.3 Verificar contra Supabase local con el catálogo de C-21 cargado

## 5. Documentación y verificación

- [x] 5.1 `CHANGES.md` (C-23 y C-53 `nutricion-favoritos-copias-historial` nuevo) y KB
- [x] 5.2 Verificación visual contra el mockup aprobado (capturas en `mockups/verify/`)
- [x] 5.3 `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db` y `openspec validate c-23-mobile-nutricion-diario-registro --strict` en verde
