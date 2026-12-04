# Tasks

> TDD (regla dura 8). En cada grupo va primero el test en rojo (Jest con SQLite real en memoria vía `sql.js`, o pgTAP contra Supabase local) y después el código que lo pone en verde. Rama: `change/c-15-mobile-offline-sqlite-outbox`. Decisiones del usuario (2026-12-03): D2 opción A (web con sql.js en memoria), D6 opción A (solo se sincronizan los terminados), D11 opción A (RPC `ultimas_series_por_ejercicio`).

## 1. Preparación

- [x] 1.1 Instalar `expo-sqlite`, `expo-network` y `expo-file-system` con `npx expo install`, y `sql.js` como dependencia de desarrollo. Sumar a `jest.setup.ts` los mocks de `expo-network` y `expo-file-system`. Verificar que los tests actuales siguen en verde.
- [x] 1.2 Crear `src/offline/base/base-local.ts` (la interfaz) y el adaptador de pruebas sobre `sql.js` en `src/offline/pruebas/`. Crear `base-local.native.ts` (expo-sqlite) y `base-local.web.ts` según D2.

## 2. Esquema local

- [x] 2.1 Test de migraciones: una base vacía llega a la última versión, correrlas dos veces no hace nada, existen las tablas e índices de D3, y el índice parcial impide dos sesiones en curso del mismo socio y cadena. Implementar `migraciones.ts`.

## 3. Dispositivo y sesión local

- [x] 3.1 Test e implementación de `dispositivo.ts` (D4): se crea una vez y no cambia al cerrar sesión.
- [x] 3.2 Tests de `sesion-local.ts` (D5): empezar vacío y desde una rutina, sesión en curso duplicada, agregar, quitar y reordenar ejercicios, superseries, series (agregar, editar, marcar, quitar, tombstone después de sincronizar), valores inválidos que no se guardan, terminar con el título por defecto, descartar sin dejar nada, editar un terminado (sube la versión solo si estaba sincronizado). Implementar.
- [x] 3.3 Test del cierre forzado: exportar la base de `sql.js` a mitad de la sesión, abrir otra instancia y detectar la sesión en curso con todas sus series. Implementar `sesionEnCurso()`.
- [x] 3.4 Test e implementación de `armar-pedido.ts`: las filas locales se convierten en un pedido que pasa `entrenamientoSyncSchema`, en las unidades canónicas.

## 4. Outbox y sincronizador

- [x] 4.1 Servidor falso de pruebas con la regla de versiones de C-14 y la simulación de fallos.
- [x] 4.2 Tests de `outbox.ts` y `sincronizador.ts` (D6, D7):
  - modo avión completo;
  - respuesta perdida sin duplicados;
  - backoff con tope de 15 minutos y sin gastar intentos sin red;
  - errores definitivos que quedan rechazados, y `reintentar`;
  - `CADENA_SUSPENDIDA` con espera larga;
  - cambios locales mientras se sincroniza;
  - versión mayor en el servidor;
  - un pendiente que falla no bloquea a los demás;
  - un solo proceso a la vez;
  - el 100 % de las series conservadas en todos los caminos.

  Implementar.
- [x] 4.3 Test de separación por socio y cadena (D8), y `hayPendientes()`. Implementar.
- [x] 4.4 Test e implementación de `red.ts` (D9): disparadores de apertura, reconexión, primer plano, terminar y vencimiento del próximo intento.

## 5. Foto diferida

- [x] 5.1 Tests de `foto.ts` (D10): copia a la carpeta de la app; subida con la ruta `{usuario}/{entrenamiento}/{archivo}`; el entrenamiento se sincroniza sin esperar a la foto; reintento con backoff; cambiar, quitar o descartar borra la copia local. Implementar.

## 6. "Anterior"

- [x] 6.1 (D11 A) Escribir `supabase/tests/280_ultimas_series.test.sql` y verificar que falla: la sesión más reciente, sin calentamientos ni series o entrenamientos borrados, solo lo propio y de la cadena pedida, anónimo rechazado. Crear `supabase/migrations/20261210120000_ultimas_series.sql` con `public.ultimas_series_por_ejercicio`. Verificar en verde y regenerar los tipos con `pnpm db:types`.
- [x] 6.2 Tests de `cache-anterior.ts`: actualización local al terminar sin red, carga desde el servidor, gana la sesión más reciente, y la serie en la misma posición. Implementar.

## 7. Rutinas y ejercicios sin conexión

- [x] 7.1 Tests de `cache-catalogo.ts` (D12): write-through desde las consultas de rutinas y ejercicios, refresco al abrir con conexión, lectura validada con Zod que descarta lo inválido, y `empezar({ rutina })` sin red desde la caché. Implementar y conectar con `estado/rutinas.tsx` y `estado/ejercicios.ts` sin cambiar sus pantallas.

## 8. Integración con la app

- [x] 8.1 Crear `src/estado/offline.tsx` (D1) con los hooks `useSesionEnCurso`, `useEstadoSincronizacion`, `useAnterior` y `useCatalogoSinConexion`, y montarlo en `app/_layout.tsx`. Test con RNTL: arranca el sincronizador con la sesión y la cadena activas, y se detiene al cerrar sesión.
- [x] 8.2 Limpieza de los sincronizados de más de 90 días (Risks). Test e implementación.
- [x] 8.3 Test de integración `sincronizador.integracion.ts` contra Supabase local: el mismo entrenamiento mandado dos veces deja uno solo con todas sus series. Sumar el script `test:integracion` y su paso en el job de CI que ya levanta Supabase.

## 9. Verificación

- [x] 9.1 Correr `pnpm lint`, `pnpm typecheck`, `pnpm test` (todo el monorepo), `npx supabase test db` y `npx openspec validate c-15-mobile-offline-sqlite-outbox --strict`.
- [ ] 9.2 Verificación manual en un dispositivo o emulador Android con Expo Go o un build de desarrollo: **Pasa a la verificación de C-16 (decisión del usuario, 2026-12-04): sin pantallas, la prueba pedía un botón de depuración descartable; se hace con las pantallas reales de C-16.**
  - entrenar en modo avión real;
  - cerrar la app desde el sistema a mitad de la sesión y retomarla (con un botón de depuración temporal, porque la pantalla llega en C-16);
  - volver la red y ver el entrenamiento en la base local de Supabase.

  Registrar el resultado. Si no hay dispositivo, dejarlo anotado como pendiente manual.
- [x] 9.3 Confirmar que `pnpm --filter mobile build` (exportación web) sigue compilando con el adaptador web de D2.
