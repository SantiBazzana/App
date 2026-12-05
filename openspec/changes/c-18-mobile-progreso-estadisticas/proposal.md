## Why

El socio ya entrena, guarda sin conexión y ve un resumen al terminar (C-14 a C-17), pero no tiene dónde mirar cómo viene: la tarjeta "Esta semana" de Inicio muestra ceros fijos y la sección "Tu historial" de la ficha del ejercicio está siempre vacía. US-040, US-041 y US-042 (y la parte de racha de US-080) piden estadísticas generales, progreso por ejercicio y un mapa muscular semanal. Los cálculos ya existen en `packages/shared` (volumen, 1RM, distribución muscular, racha) y el servidor ya guarda entrenamientos y récords: falta leer ese historial y mostrarlo.

## What Changes

- **Inicio con datos reales**: la tarjeta "Esta semana" muestra entrenamientos de la semana, semanas de racha y volumen de la semana, y lleva a una pantalla nueva de Progreso.
- **Pantalla de Progreso** (estadísticas generales, US-040 y racha de US-080):
  - Total de entrenamientos y racha semanal (lunes a domingo, hora local; RN-PR-03).
  - Gráfico semanal con selector de métrica (Duración / Volumen / Repeticiones) y de período (3 meses, 6 meses, 1 año).
  - Calendario mensual con los días entrenados; al tocar un día se ven los entrenamientos de ese día.
  - Mapa muscular de la semana sobre un cuerpo (frente y espalda) coloreado según las series por músculo: 1 por primario y 0,5 por secundario (US-042, RN-PR-04), con la lista de músculos y sus series como alternativa accesible.
  - Lista de los ejercicios entrenados, que lleva al progreso de cada uno.
- **Progreso por ejercicio** (US-041) en la ficha del ejercicio, donde hoy está "Tu historial":
  - Mejor peso, mejor serie, 1RM estimado (Epley con tope de 12 reps, RN-PR-01), volumen por sesión y repeticiones totales.
  - Gráfico de evolución por sesión con selector de métrica.
  - Récords personales con su fecha, tal como los confirmó el servidor (RN-PR-02).
  - Las últimas sesiones con sus series.
- **Lectura del historial desde el servidor**: dos funciones de solo lectura (`security invoker`) que devuelven solo los entrenamientos del propio socio en la cadena activa:
  - una lista liviana de entrenamientos terminados (fecha, duración, volumen, repeticiones y series por ejercicio), para las estadísticas generales;
  - las series que cuentan de un ejercicio en cada sesión, para el progreso por ejercicio.
- **Sin conexión**: las estadísticas se calculan con lo que hay en el teléfono (los últimos 90 días y lo pendiente de sincronizar) y la pantalla lo avisa. Los entrenamientos pendientes de sincronizar se suman a lo que devuelve el servidor sin duplicarse.
- Los cálculos nuevos (cubetas semanales, mejor serie, repeticiones de un entrenamiento, métricas por sesión de un ejercicio, días del calendario) se agregan a `packages/shared` con tests, sin repetir fórmulas en la UI (regla dura 6).

## Capabilities

### New Capabilities
- `progreso-y-estadisticas`: lo que el socio ve de su progreso en la app: la tarjeta de Inicio, la pantalla de Progreso (totales, racha, gráfico semanal, calendario, mapa muscular, ejercicios entrenados) y el progreso por ejercicio, con su comportamiento sin conexión.

### Modified Capabilities
- `metricas-de-entrenamiento`: suma cómo se definen la mejor serie de un ejercicio, las repeticiones de un entrenamiento, las métricas por sesión de un ejercicio y la agrupación por semana local para el gráfico.
- `entrenamientos-y-sincronizacion`: suma la lectura del historial propio para estadísticas y progreso, con el mismo aislamiento por socio y por cadena.
- `ejercicios-en-la-app`: suma que la sección "Tu historial" de la ficha muestre el progreso del socio en ese ejercicio cuando tiene sesiones (el estado vacío queda para cuando no las tiene).

## Impact

- **Móvil** (`apps/mobile`):
  - Ruta nueva `progreso` (pantalla de Progreso) y componentes de gráfico de barras y de línea, calendario y mapa muscular, dibujados con `react-native-svg` (ya instalado).
  - Cambios en `(tabs)/inicio.tsx`, en la ficha `ejercicios/[id]/index.tsx` y en `i18n/es-AR.ts`.
  - Nuevo módulo de datos de progreso (`estado/progreso.ts`) con TanStack Query y la lectura local en `offline/`.
- **Base de datos**: una migración en `supabase/migrations/` con las dos funciones de lectura y sus `grant execute`; tests pgTAP de que un socio no ve el historial de otro ni el de otra cadena, y de que no cuentan los entrenamientos borrados ni en curso. Sin tablas nuevas.
- **Shared** (`packages/shared/src/entrenamiento/`): funciones nuevas con tests (TDD), entre ellas la racha con zona horaria y el 1RM con tope de 12 reps que ya existen y se reutilizan.
- **Governance**: MEDIO. Solo lectura de datos propios; el acceso lo controla el RLS de C-14, que no cambia.
- **Diseño**: es un change visual. Requiere un mockup aprobado (design-system rev. 1) antes de apply.
