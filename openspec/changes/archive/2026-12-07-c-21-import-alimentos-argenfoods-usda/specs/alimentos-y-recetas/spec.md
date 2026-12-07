## ADDED Requirements

### Requirement: Sinónimos de los alimentos
Cada alimento SHALL poder guardar hasta 10 sinónimos de su nombre, de 1 a 60 caracteres cada uno, para encontrarlo con cualquiera de sus nombres (por ejemplo, "palta" y "aguacate"). La base MUST rechazar un sinónimo vacío o una lista de más de 10.

#### Scenario: Alimento con sinónimo
- **WHEN** se guarda "Palta" con el sinónimo "aguacate"
- **THEN** el alimento queda con ese sinónimo

#### Scenario: Demasiados sinónimos
- **WHEN** se intenta guardar un alimento con 11 sinónimos
- **THEN** la base lo rechaza
