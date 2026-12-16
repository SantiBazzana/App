# roles-y-alcance-por-sede

## MODIFIED Requirements

### Requirement: Roles por cadena
Una persona SHALL poder tener en una misma cadena uno o más de estos roles: socio, entrenador, nutricionista, administrador de sede, Jefe de Administradores y profesional. Cada rol es una membresía distinta y no puede repetirse para la misma persona y cadena.

#### Scenario: Socio y entrenador a la vez
- **GIVEN** una persona que es entrenadora en "Cadena Norte"
- **WHEN** se le da también la membresía de socio en la misma cadena
- **THEN** tiene dos membresías activas en "Cadena Norte", una por rol

#### Scenario: Rol repetido
- **GIVEN** una persona que ya es entrenadora en la sede Centro
- **WHEN** el administrador de Centro intenta darla de alta otra vez como entrenadora de Centro
- **THEN** la operación se rechaza con el código `MEMBRESIA_EXISTENTE`

## ADDED Requirements

### Requirement: Alta y baja de nutricionistas por sede
Un administrador de sede SHALL poder dar de alta a una persona como nutricionista en sus sedes y quitarla de esas sedes, y el Jefe de Administradores en cualquier sede de la cadena. MUST rechazarse sobre una sede que no administra. Al quitarla de su última sede, su membresía de nutricionista MUST pasar a baja y sus vínculos con socios MUST terminar.

#### Scenario: Alta por el admin de sede
- **WHEN** la admin de Centro suma a una persona como nutricionista en Centro
- **THEN** esa persona queda como nutricionista de Centro

#### Scenario: Sede ajena
- **WHEN** la admin de Centro intenta sumar una nutricionista en Norte
- **THEN** se rechaza con `SIN_PERMISO`

#### Scenario: Entrenador intenta sumar
- **WHEN** un entrenador intenta sumar una nutricionista
- **THEN** se rechaza con `SIN_PERMISO`
