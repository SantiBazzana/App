# Proposal

## Why

Las reglas de cálculo del producto (volumen, 1RM, distribución muscular, rachas, calorías y macros, validación de alimentos, unidades) se van a usar en la app móvil (incluso sin conexión), en el panel web y en el servidor. Si cada uno las implementa por su cuenta, tarde o temprano dan resultados distintos (regla dura 6). Además, las pantallas que vienen desde C-04 necesitan los tokens del design system como código, no solo como CSS (regla dura 9). C-03 está en el camino crítico y desbloquea C-04.

## What Changes

- `packages/shared` pasa de vacío a ser el **núcleo de dominio**:
  - Enums del dominio: equipamiento, músculos, tipos de ejercicio, tipos de serie, roles, tipos de consentimiento, momentos de comida, objetivos, niveles de actividad, sexo y unidades.
  - Cálculos de entrenamiento: volumen (incluidos peso corporal, lastre y asistido), 1RM estimado con Epley, distribución de series por músculo y racha semanal.
  - Cálculos nutricionales: edad, Mifflin-St Jeor con factor de actividad, metas por objetivo, reparto inicial de macros y la regla de menores de 18.
  - Validación: esquemas Zod para los formularios con reglas ya definidas (ejercicio personalizado, alimento personalizado y receta, valores de una serie según el tipo de ejercicio, datos del cuestionario nutricional) y la advertencia del 15 % de kcal contra macros.
  - Conversión de unidades kg ↔ lb y km ↔ m, solo para presentación.
  - Un único archivo de **parámetros nutricionales por defecto** (SU-10 y SU-11), editable cuando un nutricionista los valide (PA-07).
- `packages/ui-tokens` pasa de reservado a ser el **puente de tokens**:
  - Se generan desde `design-system/tokens.css`, que sigue siendo la única fuente de verdad.
  - Exporta los tokens de los temas oscuro y claro con valores numéricos para React Native, la función que aplica el acento de un gimnasio y la escala de texto.
  - Un test falla si el archivo generado queda desactualizado respecto del CSS.
- Knowledge base: se registran las decisiones tomadas para este change.
  - PA-08: sexo "otro" o no informado usa el promedio de las dos fórmulas.
  - PA-11: el volumen de los ejercicios con peso corporal usa el peso del socio.
  - SU-10 y SU-11 aceptados como valores por defecto configurables.

## Capabilities

### New Capabilities
- `metricas-de-entrenamiento`: cómo se calculan volumen, 1RM estimado, distribución muscular semanal y racha a partir de las series registradas.
- `metas-nutricionales`: cómo se calcula la meta diaria de calorías y el reparto inicial de macros a partir del perfil del socio, incluida la protección para menores.
- `validacion-de-datos-de-dominio`: valores permitidos del dominio, validación de los datos que carga el usuario (ejercicios, alimentos, recetas, series) y conversión de unidades de presentación.
- `tokens-de-diseno`: cómo las apps obtienen los tokens del design system y cómo se aplica la marca de cada gimnasio sin hardcodear valores.

### Modified Capabilities
(ninguna)

## Impact

- **Código**: `packages/shared/src/**` y `packages/ui-tokens/**` (más un script generador). Todavía no hay pantallas que los consuman; eso empieza en C-04.
- **Dependencias nuevas**: `zod` en `@app/shared`. El generador de tokens no suma dependencias.
- **Knowledge base**: `05_reglas_de_negocio.md` (RN-EN-07, RN-NU-01), `09_decisiones_y_supuestos.md` (SU-10, SU-11) y `10_preguntas_abiertas.md` (PA-08 y PA-11 resueltas).
- **Sin cambios de base de datos ni de UI.** Governance MEDIO.
