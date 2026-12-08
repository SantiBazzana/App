# Tasks

> Governance MEDIO. Visual: no empezar las secciones 4 y 5 hasta que el mockup esté aprobado.

## 1. Base (TDD con pgTAP)

- [x] 1.1 Tests pgTAP en rojo:
  - `guardar_alimento_personal`: alta con porción, edición que reemplaza la porción, fuera de rango sin restos, ajeno;
  - `guardar_receta`: alta, reemplazo de ingredientes, ingrediente no permitido, sin ingredientes;
  - recálculo de recetas al editar un alimento, con el ítem del diario intacto;
  - `buscar_recetas`: sin acentos, sin texto, ajena, dada de baja;
  - `agregar_a_comida` con receta propia y ajena.
- [x] 1.2 Migración hasta verde; `pnpm test:db` completo y `pnpm db:types`.

## 2. Dominio compartido (TDD con Vitest)

- [x] 2.1 `valoresPor100g`, `totalesDeReceta` y `vistaPreviaReceta`, con paridad contra el trigger de C-20.

## 3. Mockup

- [x] 3.1 Mockup a 390 × 844 y 1440 × 900, con capturas en `mockups/previews/`. Pantallas:
  - Mis alimentos y recetas, vacía y con datos;
  - formulario de alimento, con el aviso del 15 % y fuera de límites;
  - formulario de receta y agregar ingrediente;
  - Agregar con recetas y crear;
  - detalle de receta;
  - sin conexión.
- [x] 3.2 Registrar la aprobación del usuario en `design.md`.

## 4. App (después del mockup aprobado)

- [x] 4.1 Servicio y estado (TanStack Query) con tests.
- [x] 4.2 Pantallas según el mockup, con tests de cada escenario de `alimentos-propios-en-la-app`.
- [x] 4.3 Verificar contra Supabase local con el catálogo de C-21 cargado.

## 5. Documentación y verificación

- [x] 5.1 `CHANGES.md` y KB (US-053).
- [x] 5.2 Verificación visual contra el mockup aprobado, con capturas en `mockups/verify/`.
- [x] 5.3 En verde:
  - `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:db`;
  - `openspec validate c-24-alimentos-recetas-personalizados --strict`.
