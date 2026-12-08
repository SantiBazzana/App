## ADDED Requirements

### Requirement: Alta y edición del alimento propio en una operación
El sistema SHALL crear o editar un alimento personal del socio en su cadena junto con su porción de referencia en una sola operación, con fuente "usuario" y sin verificar. Editar SHALL reemplazar la porción de referencia. Solo el dueño SHALL poder editarlo.

#### Scenario: Alta con porción
- **WHEN** un socio guarda un alimento nuevo con la porción "unidad" de 50 g
- **THEN** quedan el alimento personal y su porción "unidad" de 50 g

#### Scenario: Valores fuera de rango
- **WHEN** manda 950 kcal cada 100 g
- **THEN** la base lo rechaza y no queda ni el alimento ni la porción

#### Scenario: Alimento ajeno
- **WHEN** un socio intenta editar el alimento personal de otro socio
- **THEN** la base lo rechaza

### Requirement: Alta y edición de la receta en una operación
El sistema SHALL crear o editar una receta del socio con todos sus ingredientes (de 1 a 50) en una sola operación. Editar SHALL reemplazar los ingredientes. Los totales por porción SHALL quedar calculados por la base.

#### Scenario: Reemplazar ingredientes
- **WHEN** un socio edita una receta de 3 ingredientes y la guarda con 2
- **THEN** la receta queda con esos 2 y sus totales recalculados

#### Scenario: Ingrediente no permitido
- **WHEN** incluye un alimento personal de otro socio
- **THEN** la base rechaza la receta entera

### Requirement: Recetas al día con sus alimentos
Cuando cambian las kcal o los macros de un alimento, el sistema SHALL recalcular los totales por porción de las recetas no borradas que lo usan. Los ítems ya registrados MUST NOT cambiar.

#### Scenario: Editar un alimento de una receta
- **GIVEN** una receta de 1 porción con 100 g de un alimento de 100 kcal cada 100 g, ya registrada en el almuerzo
- **WHEN** el socio cambia ese alimento a 200 kcal cada 100 g
- **THEN** la receta pasa a 200 kcal por porción y el ítem del almuerzo sigue con 100 kcal

### Requirement: Búsqueda de recetas del socio
El sistema SHALL devolver las recetas no borradas del propio socio en su cadena: todas por nombre si no hay texto, o las que coinciden sin importar acentos ni mayúsculas. MUST NOT devolver recetas de otros socios.

#### Scenario: Sin acentos
- **WHEN** un socio con la receta "Guiso de lentejas" busca "guiso lenteja"
- **THEN** la obtiene

#### Scenario: Receta ajena
- **WHEN** un socio busca el nombre de una receta de otro socio
- **THEN** no aparece
