## MODIFIED Requirements

### Requirement: Carga rápida sin detalle
El sistema SHALL permitir un ítem sin alimento ni receta, con nombre y kcal obligatorios y macros opcionales (0 si faltan), para la carga rápida de calorías. Un socio MUST NOT poder crear ítems de origen "IA" directamente: solo se crean al confirmar una foto propia con análisis terminado.

#### Scenario: Carga rápida
- **WHEN** un socio guarda un ítem de carga rápida "Alfajor" con 250 kcal
- **THEN** se guarda con 250 kcal y macros en 0

#### Scenario: Ítem de IA desde el teléfono
- **WHEN** un socio intenta guardar un ítem con origen "IA" sin pasar por la confirmación de una foto
- **THEN** la base lo rechaza
