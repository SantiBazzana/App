# panel-del-gimnasio

## ADDED Requirements

### Requirement: Panel del nutricionista
Una persona con membresía activa de `nutricionista` SHALL entrar al panel de su cadena y ver Inicio y Nutrición. Nutrición MUST mostrarse solo a quien tiene ese rol: ni el Jefe, ni el administrador de sede ni el entrenador la ven si no son además nutricionistas. El nutricionista MUST NO ver Socios, Rutinas ni las demás secciones salvo que tenga otro rol. Su Inicio SHALL mostrar cuántos socios lo eligieron, cuántos no tienen dieta y los borradores sin publicar.

#### Scenario: Nutricionista
- **WHEN** la nutricionista de Centro abre el panel
- **THEN** su navegación tiene Inicio y Nutrición

#### Scenario: Jefe sin ese rol
- **WHEN** el Jefe de "Cadena Norte" pide `/panel/<cadena>/nutricion`
- **THEN** recibe 403

#### Scenario: Entrenadora y nutricionista
- **GIVEN** una persona con los dos roles
- **WHEN** abre el panel
- **THEN** ve Inicio, Socios, Rutinas y Nutrición
