## Context

Ver proposal.md — Why. Estado actual relevante:

- **Cálculos**: `packages/shared/src/entrenamiento/` ya tiene `volumenSerie`, `serieCuenta`, `estimar1RM` (tope 12 reps), `recordsDeSerie`, `distribucionMuscular` (SU-09) y `rachaSemanal`/`semanaLocal` con zona IANA (RN-PR-03, SU-13).
- **Servidor** (C-14): `entrenamiento` guarda `inicio`, `fin`, `duracion_s` (generada), `volumen_kg` y `series_total` recalculados en SQL; `serie_registrada` guarda cada serie; `record_personal` guarda el mejor valor por ejercicio y tipo, con `logrado_en`, legible por su dueño (RLS). Índice `entrenamiento_usuario_idx (usuario_id, gimnasio_id, inicio desc)`.
- **Teléfono** (C-15): SQLite con `entrenamiento_local`, `ejercicio_local` y `serie_local`. Los sincronizados se borran a los 90 días (`DIAS_CONSERVADOS`); los pendientes y rechazados no. La caché de catálogo guarda músculo primario y secundarios (C-17 D6).
- **App**: cuatro pestañas (Inicio, Entrenamiento, Nutrición, Perfil). Inicio tiene la tarjeta "Esta semana" con ceros fijos; la ficha del ejercicio tiene "Tu historial" vacío. `react-native-svg` ya está instalado; no hay librería de gráficos.

## Goals / Non-Goals

**Goals:**
- Estadísticas generales, progreso por ejercicio y mapa muscular correctos también con meses de historial, que no dependan de los 90 días del teléfono cuando hay conexión.
- Ningún cálculo de dominio en la UI: todo pasa por `packages/shared`, con tests escritos antes (regla dura 8).
- Que se vean sin conexión, avisando que son parciales.

**Non-Goals:**
- Detalle de un entrenamiento pasado (abrir uno desde el calendario) y editar o borrar entrenamientos viejos: no lo pide ninguna historia de F1 todavía.
- Logros, medallas y resumen semanal automático (resto de US-080 y US-082).
- Medidas corporales y fotos de progreso (US-043, F2), exportación CSV (C-19), vista del entrenador o del panel.
- Cachear en el teléfono las respuestas del servidor para el modo sin conexión (ver D3).

## Decisions

### D1. Dónde vive el progreso — decidido: A (usuario, 2026-12-04)

- **A (recomendada)**: se mantienen las cuatro pestañas. La tarjeta "Esta semana" de Inicio muestra datos reales y su botón "Ver progreso" abre la pantalla `/progreso` (pila, con volver). El progreso por ejercicio reemplaza "Tu historial" en la ficha del ejercicio, y también se llega desde la lista "Ejercicios" de Progreso.
- **B**: quinta pestaña "Progreso". Más a mano, pero cambia el requisito "Cuatro pestañas principales" de `navegacion-app-movil`, aprieta la barra en teléfonos chicos y Inicio queda casi vacío hasta que llegue nutrición.

Con A no cambia la navegación base y el progreso queda a un toque desde Inicio, que es donde el socio aterriza.

### D2. Lectura del historial: dos funciones de solo lectura

Migración `20261212120000_progreso.sql` con dos funciones `language sql stable security invoker set search_path = ''`, filtradas por `auth.uid()` y `p_gimnasio`, que además pasan por el RLS de C-14 (mismo patrón que `ultimas_series_por_ejercicio`):

1. `entrenamientos_para_progreso(p_gimnasio uuid)` → una fila por entrenamiento terminado y no borrado: `id`, `titulo`, `inicio`, `fin`, `duracion_s`, `volumen_kg`, `reps` (suma de reps de series que cuentan), `series` (cantidad que cuentan) y `ejercicios` (`jsonb`: `[{ejercicioId, series}]` con las series que cuentan por ejercicio, para el mapa muscular). Devuelve todo el historial: son filas livianas y la racha necesita todas las semanas.
2. `series_de_ejercicio(p_gimnasio uuid, p_ejercicio uuid)` → una fila por sesión que incluyó el ejercicio: `entrenamiento_id`, `inicio`, `peso_corporal_kg`, `tipo_ejercicio` y `series` (`jsonb` con las series completadas, no borradas y que no son de calentamiento: `pesoKg`, `reps`, `duracionS`, `distanciaM`, `tipoSerie`).

El volumen por entrenamiento sale de `volumen_kg` (ya calculado por el servidor con la excepción aprobada en C-14). Las repeticiones y series se suman en SQL: es un conteo, no una fórmula de dominio. Las métricas por sesión de un ejercicio (mejor peso, mejor serie, 1RM, volumen, reps) las calcula el teléfono con `packages/shared` sobre las series crudas, así la fórmula vive en un solo lugar. Los récords con fecha se leen directo de `record_personal` (RLS).

*Alternativa descartada*: calcular todo en SQL (cubetas, 1RM por sesión). Duplicaría Epley y la lógica de semanas locales fuera de la excepción aprobada. *Otra descartada*: leer las tablas con PostgREST y armar todo en el cliente: muchas filas de `serie_registrada` para las estadísticas generales, cuando solo hacen falta totales.

### D3. Sin conexión y entrenamientos pendientes

- **Con conexión**: servidor + los entrenamientos del teléfono que todavía no están en el servidor (`pendiente`, `rechazado` y los `sincronizado` cuyo `id` no vino en la respuesta), sin duplicar por `id`. Así el entreno recién terminado se ve aunque la sincronización no haya llegado.
- **Sin conexión**: solo lo del teléfono (últimos 90 días sincronizados + pendientes), con el aviso "Sin conexión: ves lo guardado en este teléfono". La racha puede salir más corta: el aviso lo cubre.
- Las filas locales se convierten al mismo formato que el servidor con `packages/shared` (volumen, reps, series que cuentan), así la pantalla consume una sola forma.
- No se persiste la respuesta del servidor en SQLite en este change (TanStack Query la mantiene en memoria mientras la app está abierta). Si el uso muestra que hace falta, es un cambio acotado en `offline/`.

### D4. Cálculos nuevos en `packages/shared`

En `src/entrenamiento/progreso.ts` (o archivos hermanos), con tests antes del código:
- `semanasDelPeriodo(ahora, zona, semanas)` y `metricasPorSemana(entrenamientos, ahora, zona, semanas)`: cubetas lunes a domingo en hora local con duración, volumen y reps; las semanas sin entrenos van en 0.
- `diasEntrenados(entrenamientos, zona)`: fechas locales `AAAA-MM-DD` con cantidad, para el calendario.
- `repeticionesDeEntrenamiento` y `seriesQueCuentan` para el lado local (D3).
- `metricasDeSesion(tipo, series, pesoCorporal)`: mejor peso, mejor serie, 1RM estimado, volumen y reps de un ejercicio en una sesión.
- `mejorSerie(...)`: ver D5.
- `nivelMuscular(series)`: escalón de color del mapa (0, >0–3, >3–6, >6–10, >10). Los umbrales son parámetros en un solo archivo.

La racha usa `rachaSemanal` sin cambios; la zona es la del teléfono (`Intl.DateTimeFormat().resolvedOptions().timeZone`), como ya hace `lib/fecha.ts` (SU-13 dice "hora local del socio").

### D5. Mejor serie — decidido: A (usuario, 2026-12-04)

- **A (recomendada)**: la serie con mayor 1RM estimado; si el ejercicio no tiene 1RM (más de 12 reps, sin peso), la de mayor volumen. Empate: la más antigua. Se muestra como "100 kg × 5".
- **B**: la serie de mayor volumen (kg × reps). Premia series largas y livianas.

Para ejercicios sin peso (duración, distancia, peso corporal sin lastre) la mejor serie es la de más reps, más duración o más distancia, según el tipo, igual que los récords de C-14.

### D6. Gráficos — decidido: A (usuario, 2026-12-04)

- **A (recomendada)**: componentes propios con `react-native-svg` (ya instalado): barras semanales y línea de evolución, con tokens del design system, etiquetas accesibles y un resumen en texto para lectores de pantalla. Sin dependencias nuevas; funciona en Expo Go.
- **B**: Victory Native, como dice la tabla de stack. Trae `@shopify/react-native-skia` y más peso; para dos gráficos simples no compensa. Se puede adoptar más adelante si el panel o la nutrición necesitan gráficos más ricos.

### D7. Mapa muscular — decidido: A (usuario, 2026-12-04)

- **A (recomendada)**: cuerpo estilizado propio en SVG (frente y espalda, regiones simples por músculo), coloreado con 5 escalones del acento de la cadena, más la lista de músculos con sus series. Semana actual con flechas a semanas anteriores. "Cardio" y "Cuerpo completo" no tienen región: van solo en la lista. El dibujo es provisorio (TBD) hasta que haya ilustración definitiva, y es reemplazable en un solo componente.
- **B**: solo la lista de músculos con barras horizontales en este change, y el cuerpo en un change posterior. Cumple el dato pero no el "cuerpo coloreado" de US-042.
- **C**: sacar US-042 de C-18 a un change propio.

### D8. Período y métricas del gráfico semanal

Selector de métrica Duración / Volumen / Repeticiones y de período 3 meses (13 semanas), 6 meses (26) y 1 año (52). Por defecto: Volumen, 3 meses. Debajo del gráfico: el total del período y el promedio semanal. El volumen respeta la unidad de presentación (kg/lb, regla dura 7).

### D9. Calendario

Mes actual con flechas para meses anteriores (hasta el primer entrenamiento). Los días entrenados se marcan con el acento; hoy con borde. Tocar un día entrenado lista debajo sus entrenamientos (título, hora, duración, volumen) sin navegar a otra pantalla (detalle fuera de alcance, ver Non-Goals). La semana empieza el lunes.

### D10. Estados

Cargando (esqueleto), sin entrenamientos (estado vacío con "Empezar entrenamiento"), sin conexión (aviso + datos locales), error del servidor (aviso con "Reintentar" y datos locales), cadena suspendida (solo lectura: se ve el progreso, no se puede empezar). Ejercicio sin historial: la ficha muestra el vacío actual de "Tu historial".

## Risks / Trade-offs

- [Historial grande: `entrenamientos_para_progreso` devuelve todo] → filas livianas (~200 por año); el índice por `(usuario_id, gimnasio_id, inicio desc)` ya existe. Si pasa de unos miles, se agrega `p_desde` y la racha se calcula con un resumen de semanas.
- [Sin conexión la racha y los totales pueden ser menores que los reales] → aviso visible en la pantalla y en la tarjeta de Inicio.
- [Zona horaria del teléfono distinta a la de la cadena (viaje)] → se usa la del teléfono, igual que el resto de la app; queda documentado.
- [El dibujo del cuerpo puede no convencer] → marcado TBD y aislado en un componente, para cambiarlo sin tocar la lógica.
- [Gráficos propios: accesibilidad] → cada gráfico tiene `accessibilityLabel` con el resumen y los valores en texto debajo.

## Migration Plan

1. Migración nueva con las dos funciones y sus `grant execute to authenticated` / `revoke ... from public, anon`. Regenerar `database.types.ts`.
2. Sin cambios de datos ni de tablas; rollback = `drop function` en una migración nueva.
3. Sin migración de SQLite: se leen las tablas existentes.

## Open Questions

- Umbrales exactos de color del mapa muscular (D4): se ajustan en un solo archivo después de probar con datos reales, sin cambiar specs.

## UI Mockups

- Design system revision: 1
- Decision: yes — 2026-12-04 (política `system-and-mockups`; pantalla nueva y cambios en Inicio y en la ficha del ejercicio)
- Mockups: `openspec/changes/c-18-mobile-progreso-estadisticas/mockups/` (`index.html`; ver `mockups/README.md`)
- Approval: approved (2026-12-04, by user)
- Preview: rendered (2026-12-04, `mockups/previews/desktop-1440-*.png` y `mobile-390-*.png`)
- Visual verify: differences (2026-12-04) — Expo web contra la Supabase local, socio ficticio del seed (`socio.centro`, 6 entrenamientos); capturas en `mockups/verify/`. Consola sin errores al cerrar.
  - Pantallas revisadas: Inicio con datos reales (390), Progreso arriba/medio/abajo con día elegido (390 y 1440), "Tu historial" de Press de banca con gráfico, récords y últimas sesiones (390 y 1440).
  - Pantallas no revisadas en navegador: vacío, sin conexión, error, libras, ejercicios sin peso y semanas anteriores del mapa. Las cubren los tests RNTL (`src/pruebas/progreso.test.tsx`) y quedan para la prueba en el iPhone (6.3).
  - Corregido durante verify: props de accesibilidad que llegaban al `<svg>` en web (error de consola), texto del gráfico en serif en web (ahora usa el token `fontSans`), hora del día en formato 12 h (ahora 24 h) y día elegido del calendario poco visible (borde con el color de texto).
  - Menor: a 1440 px la pantalla ocupa todo el ancho, como el resto de la app móvil en web; el mockup la muestra dentro de un teléfono.
  - Menor: con un solo entrenamiento por semana reciente, el gráfico de 3 meses muestra una sola barra; es el dato real del seed.
