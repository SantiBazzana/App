# Proposal

## Why

Con el diario de C-23 el socio registra lo que come, pero solo con el catálogo (612 alimentos) o con la carga rápida. No puede guardar un producto que no está en la lista (un alfajor de una marca, la barrita del gimnasio) ni sus comidas de siempre armadas en casa (una tarta, un guiso). C-24 suma los alimentos y las recetas propios (US-053, RN-AL-03 a RN-AL-05).

La base ya está desde C-20: tablas, permisos por titular y cadena, totales de receta por porción y el aviso del 15 % en `@app/shared`. Falta la app, usar las recetas en el diario y que las recetas se actualicen cuando cambia un alimento.

Decisiones del usuario (2026-12-07, "todo lo recomendado"):
1. **Pantalla "Mis alimentos y recetas"** a la que se entra desde Nutrición, para crear, editar y dar de baja. Desde "Agregar" también se puede crear un alimento o una receta y sumarlo a la comida.
2. **Las recetas se usan en el diario**: aparecen en la búsqueda de "Agregar" y se cargan por porciones.
3. **Editar un alimento propio recalcula las recetas que lo usan.** Lo ya cargado en el diario no cambia (snapshot, RN-NU-06).
4. **Los valores de un alimento propio se cargan por una porción de referencia**, como en la etiqueta; por defecto 100 g, editable. La porción queda guardada para cargarlo con un toque.

## What Changes

- **Mis alimentos y recetas** (desde Nutrición): las dos listas, con crear, editar y dar de baja.
- **Crear o editar un alimento propio**:
  - nombre y porción de referencia (nombre y gramos);
  - kcal, proteínas, carbohidratos y grasas de esa porción;
  - opcionales: marca, fibra, azúcares y sodio;
  - aviso, que no bloquea, si las kcal se alejan más del 15 % de las que dan los macros (RN-AL-04).
- **Crear o editar una receta**: nombre, cantidad de porciones e ingredientes (alimentos del catálogo o propios, en gramos), con los valores por porción a la vista (RN-AL-05).
- **Recetas en el diario**: la búsqueda de "Agregar" muestra primero las recetas del socio; se cargan de a ½ porción con vista previa.
- **Base**:
  - `guardar_alimento_personal`: crea o edita el alimento propio con su porción de referencia, en una operación;
  - `guardar_receta`: crea o edita la receta con todos sus ingredientes, en una operación;
  - `buscar_recetas`: recetas del socio, sin acentos;
  - `agregar_a_comida` acepta una receta con su cantidad de porciones;
  - al cambiar los valores de un alimento, se recalculan las recetas que lo usan.
- **`packages/shared`**: conversión de los valores de una porción a 100 g y vista previa de una receta, con tests.

## Capabilities

### New Capabilities
- `alimentos-propios-en-la-app`: pantallas para crear, editar, dar de baja y usar alimentos y recetas propios.

### Modified Capabilities
- `alimentos-y-recetas`: alta y edición en una operación, búsqueda de recetas y recetas al día cuando cambia un alimento.
- `registro-nutricional`: agregar una receta a una comida del día.

## Impact

- **Base**: una migración (tres funciones nuevas, `agregar_a_comida` ampliada y un trigger) con tests pgTAP.
- **`packages/shared`**: conversión a 100 g y vista previa de recetas.
- **Móvil**: Mis alimentos y recetas, formularios de alimento y receta, recetas en Agregar y en el detalle; i18n y tests de pantalla.
- **Visual: SÍ**: mockup aprobado antes de implementar (`system-and-mockups`).
- **Governance: MEDIO**.
- **Fuera de alcance**: código de barras (C-45), favoritos y comidas guardadas (C-53), recetas en recientes, varias porciones por alimento propio, compartir recetas.
