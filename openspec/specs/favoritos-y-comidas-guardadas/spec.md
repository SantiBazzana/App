# favoritos-y-comidas-guardadas Specification

## Purpose

Ahorrar carga en el diario: marcar alimentos y recetas como favoritos, guardar con un nombre lo que hay en un momento y volver a cargarlo entero con un toque, sin perder lo que ya no está disponible.

## Requirements

### Requirement: Favoritos
El socio SHALL poder marcar y desmarcar como favorito un alimento o una receta propia desde su detalle. En Agregar, sus favoritos MUST aparecer primero, antes de las comidas guardadas y los recientes, y tocar uno MUST abrir su detalle para elegir la cantidad. Los favoritos son del socio en la cadena activa. Un alimento o receta dado de baja MUST NOT aparecer entre los favoritos.

#### Scenario: Marcar un favorito
- **WHEN** el socio marca "Palta" con la estrella
- **THEN** "Palta" aparece en Favoritos al abrir Agregar

#### Scenario: Desmarcar
- **WHEN** el socio vuelve a tocar la estrella de "Palta"
- **THEN** "Palta" ya no aparece en Favoritos

#### Scenario: Favorito dado de baja
- **WHEN** el socio dio de baja su alimento propio "Granola casera", que era favorito
- **THEN** no aparece en Favoritos

#### Scenario: Otra persona u otra cadena
- **WHEN** otro socio, o el mismo socio en otra cadena, abre Agregar
- **THEN** no ve esos favoritos

### Requirement: Guardar una comida
El socio SHALL poder guardar con un nombre los ítems de un momento del diario, con sus cantidades. Entran los ítems con alimento, con receta y de carga rápida. El nombre MUST tener entre 1 y 80 caracteres.

#### Scenario: Guardar el desayuno
- **GIVEN** un desayuno con 2 unidades de "Huevo duro" y 1 "Pan francés"
- **WHEN** el socio lo guarda como "Desayuno de siempre"
- **THEN** "Desayuno de siempre" aparece en Comidas guardadas con 2 ítems

### Requirement: Cargar una comida guardada
Desde Agregar, el socio SHALL poder cargar una comida guardada entera en el momento y la fecha elegidos, con un toque. Los ítems MUST sumarse a lo que ya había. Los valores de los ítems con alimento o receta MUST calcularse con el alimento o la receta actuales, y los de carga rápida MUST ser los guardados. Si un alimento o una receta ya no está disponible, ese ítem MUST NOT cargarse, el resto MUST cargarse igual y la app MUST avisar cuáles quedaron afuera.

#### Scenario: Cargar en el desayuno de hoy
- **WHEN** el socio toca "Desayuno de siempre" en Agregar del desayuno de hoy
- **THEN** el desayuno de hoy suma "Huevo duro" (2 unidades) y "Pan francés" (1)

#### Scenario: Un alimento ya no está
- **GIVEN** una comida guardada con "Granola casera", que el socio dio de baja, y "Yogur"
- **WHEN** la carga
- **THEN** se agrega "Yogur" y la app avisa que "Granola casera" no se cargó porque ya no está disponible

### Requirement: Renombrar y borrar comidas guardadas
El socio SHALL poder cambiar el nombre de una comida guardada y borrarla. Borrarla MUST NOT cambiar nada de lo que ya está en el diario.

#### Scenario: Borrar una comida guardada
- **WHEN** el socio borra "Desayuno de siempre"
- **THEN** ya no aparece en Comidas guardadas y los desayunos ya cargados siguen iguales

### Requirement: Sin conexión en favoritos y comidas guardadas
Sin conexión, la app SHALL avisarlo y deshabilitar marcar favoritos, guardar comidas y cargarlas.

#### Scenario: Cargar sin conexión
- **WHEN** el socio intenta cargar una comida guardada sin conexión
- **THEN** ve el aviso y no se carga nada
