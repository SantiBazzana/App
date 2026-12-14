# Spec Delta

## MODIFIED Requirements

### Requirement: Perfil propio
El sistema SHALL permitir que cada persona lea y edite su propio perfil en cada cadena donde tiene membresía (nombre, apellido, fecha de nacimiento, sexo, altura y preferencias). La fecha de nacimiento SHALL poder cargarse solo si está vacía. MUST impedir que cambie campos reservados: la fecha de nacimiento ya cargada, la condición de superadministrador, la autorización del tutor y las fechas de alta.

#### Scenario: Edición de preferencias
- **WHEN** un socio cambia su unidad de peso a libras en su perfil de "Cadena Norte"
- **THEN** el cambio se guarda en ese perfil y su perfil de cualquier otra cadena no cambia

#### Scenario: Campo reservado
- **WHEN** un socio intenta cargar en su perfil la fecha de autorización del tutor
- **THEN** la operación no tiene efecto

#### Scenario: Cambiar la fecha de nacimiento
- **GIVEN** un socio de 16 años con su fecha cargada
- **WHEN** intenta cambiarla para figurar como adulto
- **THEN** la base lo rechaza
