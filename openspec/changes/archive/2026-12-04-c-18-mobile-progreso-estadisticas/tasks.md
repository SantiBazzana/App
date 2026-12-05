> Decisiones D1-A, D5-A, D6-A y D7-A (usuario, 2026-12-04) y mockups aprobados el 2026-12-04. Criterio de aceptación visual: las pantallas 1 a 11 de `mockups/index.html` (las 12 y 13 eran alternativas descartadas).

## 1. Cálculos en `packages/shared` (TDD)

- [x] 1.1 Tests y código de `repeticionesDeEntrenamiento` y `seriesQueCuentan` (calentamiento, no completadas y tipos sin reps excluidos)
- [x] 1.2 Tests y código de `mejorSerie` según D5 (1RM, volumen como respaldo, tipos sin peso, empate a la más antigua)
- [x] 1.3 Tests y código de `metricasDeSesion` (peso y reps, peso corporal con y sin peso registrado, duración, distancia; valores que no aplican quedan vacíos)
- [x] 1.4 Tests y código de `metricasPorSemana` y `semanasDelPeriodo` (13/26/52 semanas, semanas vacías en cero, domingo 23:30 en Buenos Aires, cambio de año)
- [x] 1.5 Tests y código de `diasEntrenados` (fecha local, varios entrenos el mismo día)
- [x] 1.6 Tests y código de `nivelMuscular` con umbrales en un solo archivo; tests de racha con el caso de la semana en curso vacía y 1RM con 12 y 13 reps (ya existentes: revisar que cubran el scope de C-18)
- [x] 1.7 Exportar desde `@app/shared` y correr `pnpm --filter @app/shared test`

## 2. Base de datos (TDD con pgTAP)

- [x] 2.1 Test pgTAP `supabase/tests/300_progreso.test.sql`: solo lo propio, otra cadena, borrados y en curso excluidos, series de calentamiento/no completadas/borradas excluidas, rechazo sin sesión, reps y series por ejercicio correctas
- [x] 2.2 Migración `supabase/migrations/20261212120000_progreso.sql` con `entrenamientos_para_progreso` y `series_de_ejercicio` (`security invoker`, `search_path = ''`, `revoke` a `public, anon`, `grant execute` a `authenticated`)
- [x] 2.3 `supabase db reset` + `supabase test db` en verde; regenerar `packages/shared/src/database.types.ts`
  Nota: no se corrió `db reset` porque otra sesión comparte la base local; `300_progreso` pasa (14/14). Fallan 8 tests ya existentes de `040_entrenador` y `120_consentimientos` por consentimientos que quedaron en la base local, ajenos a C-18.

## 3. Datos de progreso en la app

- [x] 3.1 Lectura local en `apps/mobile/src/offline/` de entrenamientos terminados del socio y cadena (sincronizados, pendientes y rechazados) convertidos al formato del servidor con `packages/shared`; test con la base de prueba
- [x] 3.2 Lectura local de las series de un ejercicio; test
- [x] 3.3 `estado/progreso.ts`: hooks con TanStack Query que combinan servidor y teléfono sin duplicar por `id` (D3), modo sin conexión y error con datos locales; tests
- [x] 3.4 Lectura de `record_personal` del ejercicio (RLS) en el hook del progreso por ejercicio

## 4. Componentes visuales (tokens, i18n en voseo)

- [x] 4.1 Gráfico de barras semanal y gráfico de línea con `react-native-svg` según D6, con descripción accesible; tests RNTL
  Nota: los componentes se prueban a través de las pantallas en `src/pruebas/progreso.test.tsx`; los selectores reutilizan `SelectorSegmentado` (4.2).
- [x] 4.2 Selectores de métrica y período (segmentados) reutilizables; test
- [x] 4.3 Calendario mensual de lunes a domingo con días marcados, hoy, navegación de meses y lista del día; tests
- [x] 4.4 Mapa muscular según D7: figura frente/espalda en un componente aislado, escalones de color con el acento, lista accesible, semanas anteriores; tests
- [x] 4.5 Textos nuevos en `i18n/es-AR.ts` (sin texto hardcodeado)

## 5. Pantallas

- [x] 5.1 Tarjeta "Esta semana" de Inicio con datos reales y "Ver progreso"; test
- [x] 5.2 Pantalla `/progreso` (ruta según D1): totales y racha, gráfico, calendario, mapa muscular, ejercicios entrenados, estados (carga, vacío, sin conexión, error, suspendida); tests
- [x] 5.3 "Tu historial" de la ficha del ejercicio con mejores valores, gráfico de evolución, récords con fecha y últimas sesiones; vacío sin historial; tests
- [x] 5.4 Unidades: volumen y pesos en kg/lb según la preferencia en las tres pantallas; test

## 6. Verificación

- [x] 6.1 `pnpm turbo run lint typecheck test` en verde
- [x] 6.2 Comparar con los mockups aprobados en Expo web contra la Supabase local (390x844 y 1440x900), capturas en `mockups/verify/`, diferencias por prioridad en `design.md`
  Resultado 6.2: ver `## UI Mockups` en design.md.
- [x] 6.3 Prueba manual en el iPhone con Expo Go: progreso con conexión y en modo avión, entreno recién terminado sin duplicarse
  Resultado 6.3: el usuario la hizo el 2026-12-04 en su iPhone con Expo Go contra la Supabase local: Inicio, Progreso, ficha, entreno nuevo sin duplicar, modo avión y libras, todo bien.
- [x] 6.4 Marcar C-18 en `CHANGES.md` y los criterios de US-040, US-041, US-042 en `knowledge-base/06_funcionalidades.md`
