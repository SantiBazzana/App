# alimentos-y-recetas

## ADDED Requirements

### Requirement: Código de barras del alimento propio
Un alimento propio SHALL poder guardar un código de barras opcional en forma canónica. Un socio MUST tener como máximo un alimento propio activo con el mismo código en la misma cadena; guardar otro con ese código MUST editar el existente. El código MUST seguir las mismas reglas de visibilidad que el resto del alimento propio.

#### Scenario: Guardar con código
- **WHEN** el socio guarda «Alfajor triple» con el código 7790040000018
- **THEN** el alimento queda con ese código y lo encuentra al escanearlo

#### Scenario: Mismo código dos veces
- **GIVEN** el socio ya tiene un alimento propio con el código 7790040000018
- **WHEN** guarda otro alimento nuevo con ese código
- **THEN** se actualiza el que ya tenía y no queda duplicado

#### Scenario: Código inválido
- **WHEN** el socio guarda un alimento con el código 12345
- **THEN** la base lo rechaza con `DATOS_INVALIDOS`
