Decisiones del usuario (2026-12-04): D2 opción A (pantalla completa + barra sobre las pestañas), D3 opción A (confirmar y aviso "Entrenamiento guardado"), D4 opción C (las series sin marcar se guardan como no hechas) y D5 opción B (sin descanso por defecto; el botón de descanso deja elegir el tiempo). No empezar `apply` sin los mockups aprobados.

## 1. Mockups (antes de apply)

- [x] 1.1 Mockups en `mockups/` con `design-system/tokens.css` y `brand.js`: sesión con rutina (precargados, una serie marcada, descanso corriendo), columnas por tipo, hoja de serie, hoja de ejercicio y reordenar, descanso corriendo y selector de tiempo del botón de descanso (rápidos y a medida), terminar con series sin marcar (confirmación que las cuenta), terminar sin nada marcado, descartar, barra de sesión en curso, diálogo "ya tenés una en curso", agregar ejercicio sin conexión, detalle de rutina con "Empezar rutina" habilitado y sin conexión. Oscuro y claro.
- [x] 1.2 Capturas a 390 × 844 y 1440 × 900 en `mockups/previews/`, README con `Approval: pending`, y aprobación del usuario registrada en `design.md`.

## 2. Dependencias

- [x] 2.1 Instalar `expo-notifications` y `expo-haptics` con `npx expo install` (sin relajar `minimumReleaseAge`); plugin de notificaciones en `app.config.ts`; mocks en `jest.setup.ts` (notificaciones y haptics). Tests actuales en verde.

## 3. Funciones puras

- [x] 3.1 Tests e implementación de `lib/sesion.ts`: columnas de los 8 tipos, formato de Anterior por tipo y unidad, numeración sin calentamientos, lectura de valores escritos (coma decimal, lb → kg, `m:ss`, km → m) y rechazo de inválidos.
- [x] 3.2 Tests e implementación de `lib/descanso.ts`: descanso solo si el ejercicio lo tiene, duración elegida a mano (0:05 a 15:00), programar, reemplazar, ±15 s con tope, cancelar, estado persistido y descartado si la sesión ya no está en curso; permiso negado.

## 4. Capa offline

- [x] 4.1 Test e implementación de `reemplazarEjercicio` (D10) en `sesion-local.ts` y su acción en `useAccionesOffline`.

## 5. Pantallas

- [x] 5.1 Ruta `sesion/` (stack de pantalla completa), encabezado con cronómetro aislado, descanso, "Terminar" y "Descartar" (la pantalla se bloquea según cada teléfono, D15). Test: empezar vacío y con rutina.
- [x] 5.2 Tarjeta de ejercicio y fila de serie con columnas por tipo, Anterior y precargados; check que guarda lo escrito y marca. Tests: un toque registra la serie precargada; columnas por tipo; libras.
- [x] 5.3 Hoja de serie (tipo, RPE/RIR excluyentes, quitar) y agregar serie. Tests.
- [x] 5.4 Hoja de ejercicio (nota, descanso, reemplazar, reordenar, quitar con confirmación) y selector de ejercicios con modo de sesión y respaldo sin conexión (D9). Tests: reemplazar; agregar sin conexión.
- [x] 5.5 Barra de descanso con ±15 s y saltar; hoja del botón de descanso (rápidos y a medida); superseries (D13). Tests: arranca al marcar solo con descanso definido, elegir a mano, se reemplaza, se cancela al desmarcar, superserie.
- [x] 5.6 Terminar (D3, D4) y descartar con confirmación. Tests: series sin marcar (se cuentan y se guardan sin marcar), nada marcado, sin conexión queda pendiente, descartar.
- [x] 5.7 Barra de sesión en curso sobre las pestañas y hook único para empezar (D2, D12). Tests: volver a la sesión; empezar con otra en curso.
- [x] 5.8 Habilitar "Empezar" en Inicio, Entrenamiento y detalle de rutina; detalle con respaldo sin conexión (D11). Tests de las pantallas existentes actualizados.

## 6. Verificación

- [x] 6.1 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm --filter mobile build` y `npx openspec validate c-16-mobile-sesion-en-vivo --strict`.
- [x] 6.2 Verificación visual contra los mockups en la web de Expo a 390 × 844 y 1440 × 900, con capturas en `mockups/verify/` y el resultado en `design.md`.
- [x] 6.3 Verificación manual en un iPhone con Expo Go (decisión del usuario, 2026-12-04; el canal "Descanso" de Android queda sin probar en un teléfono hasta tener uno):
  - registrar una serie en menos de 3 segundos con una mano;
  - descanso con la pantalla bloqueada (sonido y vibración);
  - heredada de C-15: entrenar en modo avión real, cerrar la app desde el sistema a mitad de la sesión y retomarla, y al volver la red ver el entrenamiento en la Supabase local.

  Resultado (2026-12-04, el usuario en su iPhone, contra la Supabase local): todo anduvo, incluido mover una rutina a una carpeta (C-13). La pantalla siempre encendida se probó y se sacó por decisión del usuario (D15): ahora se bloquea según cada teléfono.
