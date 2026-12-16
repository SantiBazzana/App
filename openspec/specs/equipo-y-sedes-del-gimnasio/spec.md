# equipo-y-sedes-del-gimnasio Specification

## Purpose

Define cómo el jefe y la administración del gimnasio ven y arman su equipo desde el panel (sumar personas por email, asignarles sedes y roles) y gestionan las sedes de la cadena.

## Requirements

### Requirement: Equipo del gimnasio en el panel
El panel SHALL mostrar al Jefe de Administradores a los jefes, administradores de sede y entrenadores de la cadena, y a cada administrador de sede a los administradores y entrenadores de sus sedes, con nombre, email, rol y sedes. Los jefes de administradores se muestran sin acciones.

#### Scenario: Admin de sede
- **WHEN** la admin de Centro abre Equipo
- **THEN** ve a los entrenadores y admins de Centro y no ve al equipo que trabaja solo en Norte

#### Scenario: Entrenador
- **WHEN** un entrenador pide la página de Equipo
- **THEN** recibe 403

### Requirement: Sumar al equipo por email
El Jefe de Administradores SHALL poder sumar a una persona por email como administradora de sede o entrenadora en cualquier sede activa de la cadena, y el administrador de sede solo como entrenadora en sus sedes. Si no existe una cuenta con ese email, el sistema SHALL crearla del lado del servidor y mandarle un mail con la marca de la cadena para crear su contraseña. Si existe, SHALL sumarla a la sede y avisarle por mail. MUST rechazarse un rol o una sede fuera del alcance de quien suma.

#### Scenario: Entrenadora nueva
- **WHEN** la admin de Centro suma a "profe.nueva@ejemplo.test" como entrenadora en Centro
- **THEN** la persona queda como entrenadora de Centro y le llega el mail para crear su contraseña

#### Scenario: Admin de sede intenta sumar a un admin
- **WHEN** la admin de Centro intenta sumar a alguien como administrador de sede
- **THEN** la operación se rechaza con `SIN_PERMISO`

#### Scenario: Persona que ya tiene cuenta
- **GIVEN** una persona registrada como socia de la cadena
- **WHEN** el jefe la suma como entrenadora en Norte
- **THEN** conserva su membresía de socia y suma la de entrenadora en Norte

### Requirement: Sedes de una persona del equipo
Desde Equipo, quien gestiona a una persona SHALL poder sumarla a otra sede de su alcance o quitarla de una, después de confirmar. Al quitarle su última sede, su membresía de ese rol MUST pasar a baja.

#### Scenario: Quitar la última sede
- **GIVEN** un entrenador que solo trabaja en Centro
- **WHEN** la admin de Centro lo quita de Centro y confirma
- **THEN** deja de ser entrenador de la cadena y ya no entra al panel

### Requirement: Sedes en el panel
El panel SHALL mostrar las sedes de la cadena con dirección, zona horaria, estado y cuántos socios activos y personas del equipo tiene cada una. Solo el Jefe de Administradores SHALL poder crear y cerrar sedes. El jefe y el administrador de esa sede SHALL poder editar su nombre, dirección y zona horaria. Cerrar una sede MUST pedir confirmación. Una sede cerrada se muestra aparte y sin acciones.

#### Scenario: Crear una sede
- **WHEN** el Jefe de "Cadena Norte" crea la sede "Palermo"
- **THEN** aparece activa en la lista y se puede elegir al invitar

#### Scenario: Admin edita su sede
- **WHEN** la admin de Centro cambia la dirección de Centro
- **THEN** el cambio se guarda

#### Scenario: Admin intenta crear una sede
- **WHEN** la admin de Centro intenta crear una sede
- **THEN** la operación se rechaza con `SIN_PERMISO`

#### Scenario: Cerrar una sede
- **GIVEN** la sede "Palermo" activa
- **WHEN** el jefe la cierra y confirma
- **THEN** la sede queda cerrada y ya no se puede elegir al invitar

### Requirement: Nutricionistas en Equipo
Equipo SHALL mostrar a los nutricionistas en su propio grupo, con las mismas acciones y el mismo alcance que los entrenadores, y SHALL ofrecer el rol «Nutricionista» al sumar a una persona por email. Al quitar a un nutricionista de su última sede, la confirmación MUST avisar que sus socios quedan sin seguimiento, sin decir cuántos ni quiénes.

#### Scenario: Sumar
- **WHEN** la admin de Centro suma a "nutri.nueva@ejemplo.test" como nutricionista en Centro
- **THEN** aparece en el grupo Nutricionistas y le llega el mail para crear su contraseña

#### Scenario: Quitar de la última sede
- **WHEN** la admin quita a una nutricionista de su única sede
- **THEN** antes de confirmar lee que los socios que la eligieron quedan sin seguimiento
