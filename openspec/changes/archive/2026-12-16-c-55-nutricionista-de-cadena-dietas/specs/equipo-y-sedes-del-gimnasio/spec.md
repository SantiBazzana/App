# equipo-y-sedes-del-gimnasio

## ADDED Requirements

### Requirement: Nutricionistas en Equipo
Equipo SHALL mostrar a los nutricionistas en su propio grupo, con las mismas acciones y el mismo alcance que los entrenadores, y SHALL ofrecer el rol «Nutricionista» al sumar a una persona por email. Al quitar a un nutricionista de su última sede, la confirmación MUST avisar que sus socios quedan sin seguimiento, sin decir cuántos ni quiénes.

#### Scenario: Sumar
- **WHEN** la admin de Centro suma a "nutri.nueva@ejemplo.test" como nutricionista en Centro
- **THEN** aparece en el grupo Nutricionistas y le llega el mail para crear su contraseña

#### Scenario: Quitar de la última sede
- **WHEN** la admin quita a una nutricionista de su única sede
- **THEN** antes de confirmar lee que los socios que la eligieron quedan sin seguimiento
