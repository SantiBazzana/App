## ADDED Requirements

### Requirement: Agregar a una comida del día
El sistema SHALL agregar un ítem a la comida de un día y momento del socio, creándola si no existe, en una sola operación, de modo que no queden dos comidas no borradas para el mismo día y momento. Rige el mismo permiso que el resto de sus datos de nutrición.

#### Scenario: Primera comida del momento
- **WHEN** un socio agrega un ítem al almuerzo de hoy sin haber registrado almuerzo
- **THEN** se crea el almuerzo de hoy con ese ítem

#### Scenario: Comida existente
- **WHEN** agrega un segundo ítem al mismo almuerzo
- **THEN** queda en la misma comida, sin crear otra

#### Scenario: Sin consentimiento
- **WHEN** un socio sin el consentimiento de registro nutricional intenta agregar un ítem
- **THEN** la base lo rechaza

### Requirement: Alimentos recientes del socio
El sistema SHALL devolver los alimentos que el socio usó en sus comidas no borradas de su cadena, ordenados por el último uso y sin repetir, con la porción, la cantidad o los gramos de esa última vez.

#### Scenario: Último uso
- **GIVEN** un socio que registró "Banana" el lunes con 1 unidad y el miércoles con 2
- **WHEN** pide sus recientes
- **THEN** "Banana" aparece una vez, con 2 unidades
