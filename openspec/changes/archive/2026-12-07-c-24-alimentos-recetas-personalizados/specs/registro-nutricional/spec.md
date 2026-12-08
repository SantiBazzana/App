## MODIFIED Requirements

### Requirement: Agregar a una comida del día
El sistema SHALL agregar un ítem a la comida de un día y momento del socio, creándola si no existe, en una sola operación, de modo que no queden dos comidas no borradas para el mismo día y momento. El ítem SHALL poder ser un alimento con porción o gramos, una receta propia con su cantidad de porciones, o una carga rápida. Rige el mismo permiso que el resto de sus datos de nutrición.

#### Scenario: Primera comida del momento
- **WHEN** un socio agrega un ítem al almuerzo de hoy sin haber registrado almuerzo
- **THEN** se crea el almuerzo de hoy con ese ítem

#### Scenario: Comida existente
- **WHEN** agrega un segundo ítem al mismo almuerzo
- **THEN** queda en la misma comida, sin crear otra

#### Scenario: Sin consentimiento
- **WHEN** un socio sin el consentimiento de registro nutricional intenta agregar un ítem
- **THEN** la base lo rechaza

#### Scenario: Receta por porciones
- **WHEN** un socio agrega 1,5 porciones de su receta de 250 kcal por porción
- **THEN** el ítem queda con 375 kcal y el nombre de la receta

#### Scenario: Receta ajena
- **WHEN** un socio intenta agregar la receta de otro socio
- **THEN** la base lo rechaza
