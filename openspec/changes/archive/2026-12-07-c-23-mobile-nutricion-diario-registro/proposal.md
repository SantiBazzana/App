# Proposal

## Why

La nutrición todavía no se puede usar: el socio configura sus metas (C-22) y hay un catálogo de 612 alimentos (C-21), pero no puede registrar lo que come. C-23 suma el diario del día, el corazón de la rama de nutrición (US-051, Flujo 3).

Decisiones del usuario (2026-12-07):
1. **Se divide el alcance.** C-23 es el diario del día. Favoritos, comidas guardadas, copiar comida o día e historial semanal y mensual pasan a un change nuevo, **C-53** `nutricion-favoritos-copias-historial`.
2. **Los 5 momentos quedan fijos** (desayuno, almuerzo, merienda, cena y colaciones). Renombrarlos o agregar otros queda para más adelante (RN-NU-04).
3. **El agua entra en C-23.**

## What Changes

- **Diario del día** en la pestaña Nutrición, debajo de "Metas de hoy" (C-22):
  - kcal consumidas y restantes, y barras de proteínas, carbohidratos y grasas contra la meta del tipo de día (entreno o descanso);
  - los 5 momentos con sus ítems y el subtotal de cada uno;
  - moverse entre días (anterior y siguiente, hasta hoy).
- **Agregar a un momento**:
  - búsqueda en el catálogo sin acentos y por sinónimo, con los alimentos recientes arriba;
  - elegir porción casera o gramos, con vista previa de kcal y macros antes de guardar;
  - carga rápida de calorías (nombre y kcal, macros opcionales).
- **Editar y borrar**: cambiar la cantidad o la porción de un ítem, o borrarlo.
- **Agua**: vasos de 250 ml que se suman y se quitan, contra la meta de agua si existe.
- **Base**: tres funciones nuevas con la seguridad del usuario (RLS de C-20):
  - `buscar_alimentos`: globales y personales propios, sin acentos, por nombre o sinónimo;
  - `alimentos_recientes`: los últimos alimentos que usó el socio, con la última cantidad;
  - `agregar_a_comida`: crea la comida del día y momento si no existe y le agrega el ítem, en una sola operación.
- **`packages/shared`**: totales del día y progreso contra la meta (regla dura 6), con tests.
- **Sin conexión**: la nutrición funciona solo con conexión en F1 (PA-06); se muestra un aviso y no se pierde lo tipeado.

## Capabilities

### New Capabilities
- `diario-de-comidas`: el diario del día en la app (totales, momentos, agregar, editar, borrar, agua y navegación entre días).

### Modified Capabilities
- `alimentos-y-recetas`: requisito nuevo de búsqueda de alimentos para el socio.
- `registro-nutricional`: requisitos nuevos de agregar a una comida del día y de alimentos recientes.

## Impact

- **Base**: una migración con las tres funciones y tests pgTAP.
- **`packages/shared`**: cálculo de totales y progreso.
- **Móvil**: pantallas del diario, buscador, detalle del alimento con cantidad, carga rápida y agua; i18n; tests de pantalla.
- **Docs**: `CHANGES.md` (C-23 y el nuevo C-53), KB.
- **Visual: SÍ**: mockup aprobado antes de implementar (`system-and-mockups`).
- **Fuera de alcance**: favoritos, comidas guardadas, copiar e historial (C-53); alimentos y recetas propios (C-24); foto con IA (C-27 a C-29); renombrar momentos.
