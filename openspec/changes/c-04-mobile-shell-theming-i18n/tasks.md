# Tasks

> Rama: `change/c-04-mobile-shell-theming-i18n`. Governance MEDIO. **Visual: requiere mockup aprobado antes de la tarea 1.1** (`mockups/README.md` con `Approval: approved`).
> Aceptación visual: las pantallas implementadas tienen que coincidir con los mockups aprobados en `mockups/` y sus capturas en `mockups/previews/`.

## 1. Base: dependencias, textos y apariencia

- [x] 1.1 Agregar `@app/ui-tokens`, `@supabase/supabase-js`, `expo-secure-store`, `jest-expo` y `@testing-library/react-native` a `apps/mobile`, y configurar Jest; verificar con `npx expo install --check` y un test de humo en verde
- [x] 1.2 Crear `src/i18n/es-AR.ts` con todas las claves de las pantallas del mockup y el helper `t()` tipado; verificar con un test que una clave inexistente no compila (`@ts-expect-error`) y que las etiquetas de roles vienen de `@app/shared`
- [x] 1.3 Crear `AparienciaProvider` y `useApariencia()` (tema, escala y marca, D2) más la regla ESLint que prohíbe colores hex en `src`; verificar con tests de cambio de tema, escala "Grande" (16 → 18,4) y marca con #ff7a3d y con un color inválido

## 2. Componentes base

- [x] 2.1 Implementar Boton (primario, secundario, fantasma, peligro, deshabilitado), CampoTexto, Tarjeta, FilaLista, Interruptor, SelectorSegmentado y EstadoVacio con los tokens; verificar con tests de render por variante y áreas táctiles de 48 px o más
- [x] 2.2 Implementar la TabBar del design system (ícono, texto y acento en la pestaña activa); verificar con un test de selección

## 3. Navegación

- [x] 3.1 Rutas `(auth)/bienvenida` y `(tabs)/{inicio,entrenamiento,nutricion,perfil}` con la guarda de sesión (D1); verificar los escenarios "Sin sesión", "Pestañas visibles", "Cambio de pestaña" y "Sesión cerrada" con tests
- [x] 3.2 Estados vacíos de Inicio, Entrenamiento y Nutrición según el mockup; verificar los escenarios de estados vacíos con tests

## 4. Sesión, preferencias y cadena activa

- [x] 4.1 Cliente de Supabase con sesión en `expo-secure-store` y login de desarrollo solo con `__DEV__` (D5); verificar el login contra la base local con `socio.centro@ejemplo.test` y que el bundle de producción (`expo export`) no incluye la pantalla de desarrollo
- [x] 4.2 Preferencias en Perfil (unidad, tema y tamaño) leídas y guardadas en `perfil` con caché local (D3); verificar con tests de "Cambio de unidad" (100 kg → 220,5 lb) y contra la base local que el cambio se guarda
- [x] 4.3 Cadena activa: función pura de elección (Vitest, escenarios del spec), contexto, hoja "Cambiar de gimnasio" (solo con más de una cadena) y sedes habituales en Perfil; verificar con tests y contra la base local con `socio.dos.cadenas@ejemplo.test`

## 5. Verificación visual e integral

- [x] 5.1 Capturar las pantallas implementadas (web de Expo, 390 × 844, oscuro y claro, cadena naranja y plataforma) en `mockups/verify/` y compararlas con el mockup aprobado; documentar las diferencias por prioridad (blocker, major, minor) y registrar `Visual verify` en `design.md`
- [x] 5.2 Correr `pnpm lint && pnpm typecheck && pnpm test && pnpm build` y `openspec validate c-04-mobile-shell-theming-i18n --strict`; verificar todo en verde

## Workflow follow-up

- Commit, PR y merge con squash cuando el usuario lo pida.
- Después del merge: archivar el change y marcar C-04 en `CHANGES.md`.
