# roles-y-alcance-por-sede Specification

## Purpose
Define los roles de una cadena (Jefe de Administradores, administrador de sede, entrenador, socio y profesional), quién da de alta y de baja a quién, en qué sedes actúa cada uno y a qué socios puede ver un entrenador.

## Requirements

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

### Requirement: Gestión de sedes
Solo el Jefe de Administradores de una cadena (y el superadministrador) SHALL poder crear sedes, cambiarles nombre, dirección y zona horaria, y cerrarlas. Un administrador de sede SHALL poder editar los datos de sus sedes, pero no crear ni cerrar sedes.

#### Scenario: Jefe crea una sede
- **WHEN** el Jefe de Administradores de "Cadena Norte" crea la sede "Sur"
- **THEN** la sede queda creada y activa en "Cadena Norte"

#### Scenario: Admin de sede intenta crear una sede
- **WHEN** un administrador de la sede Centro intenta crear una sede
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

### Requirement: Alta y baja de administradores de sede
Solo el Jefe de Administradores (y el superadministrador) SHALL poder dar de alta a una persona como administrador de una o más sedes de su cadena y darla de baja. Una sede puede tener varios administradores.

#### Scenario: Dos administradores en la misma sede
- **WHEN** el Jefe de Administradores da de alta a dos personas como administradoras de la sede Centro
- **THEN** la sede Centro tiene dos administradores activos

#### Scenario: Admin de sede intenta crear otro admin
- **WHEN** un administrador de la sede Centro intenta dar de alta a otro administrador
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

### Requirement: Alta y baja de entrenadores por sede
Un administrador de sede SHALL poder dar de alta a una persona como entrenador en sus sedes y quitarla de esas sedes. MUST rechazarse la operación sobre una sede que no administra. El Jefe de Administradores puede hacerlo en cualquier sede de la cadena. Al quitar a un entrenador de su última sede, su membresía de entrenador pasa a baja.

#### Scenario: Entrenador en dos sedes
- **GIVEN** un entrenador dado de alta en la sede Centro por su administrador
- **WHEN** el administrador de la sede Norte lo da de alta también en Norte
- **THEN** el entrenador trabaja en Centro y en Norte con una sola membresía de entrenador

#### Scenario: Sede ajena
- **WHEN** el administrador de la sede Centro intenta quitar a un entrenador de la sede Norte
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

#### Scenario: Baja de la última sede
- **GIVEN** un entrenador que trabaja solo en la sede Centro
- **WHEN** el administrador de Centro lo quita de esa sede
- **THEN** su membresía de entrenador queda en baja y deja de ver socios

### Requirement: La cadena nunca queda sin Jefe de Administradores
El sistema MUST rechazar la baja del último Jefe de Administradores activo de una cadena. Solo el superadministrador SHALL poder dar de alta o de baja a Jefes de Administradores.

#### Scenario: Último jefe
- **GIVEN** "Cadena Sur" con un solo Jefe de Administradores
- **WHEN** el superadministrador intenta darlo de baja
- **THEN** la operación se rechaza con el código `ULTIMO_JEFE_ADMIN`

### Requirement: Sedes habituales del socio
Un socio SHALL poder agregar y quitar sus sedes habituales entre las sedes activas de su cadena, y cada sede habitual MUST guardar su origen: elegida por el socio, sumada por un entrenamiento o sumada por el control de acceso. Solo puede agregar sedes de una cadena en la que tiene membresía activa.

#### Scenario: Socio elige dos sedes
- **WHEN** un socio de "Cadena Norte" agrega las sedes Centro y Norte
- **THEN** tiene dos sedes habituales con origen "elegida"

#### Scenario: Sede de otra cadena
- **WHEN** un socio de "Cadena Norte" intenta agregar una sede de "Cadena Sur"
- **THEN** la operación se rechaza con el código `SEDE_DE_OTRA_CADENA`

#### Scenario: Sede cerrada
- **WHEN** un socio intenta agregar una sede cerrada de su cadena
- **THEN** la operación se rechaza con el código `SEDE_CERRADA`

### Requirement: Socios visibles para un entrenador
Un entrenador SHALL poder ver a los socios que tengan al menos una sede habitual en común con las sedes donde trabaja **y** que hayan dado, en esa cadena, el consentimiento vigente de compartir con el entrenador. MUST NO ver socios de otras sedes ni socios sin ese consentimiento, y MUST dejar de verlos en la consulta siguiente a que lo retiren.

#### Scenario: Sin consentimiento
- **GIVEN** un socio de la sede Centro que no dio el consentimiento de compartir con entrenadores
- **WHEN** un entrenador de la sede Centro pide sus socios visibles
- **THEN** ese socio no aparece

#### Scenario: Otra sede
- **GIVEN** un socio de la sede Norte que dio el consentimiento
- **WHEN** un entrenador que trabaja solo en la sede Centro pide sus socios visibles
- **THEN** ese socio no aparece

#### Scenario: Con consentimiento
- **GIVEN** un socio de la sede Centro que dio el consentimiento en su cadena
- **WHEN** un entrenador de la sede Centro pide sus socios visibles
- **THEN** ese socio aparece con su nombre y apellido

### Requirement: Alcance de los administradores
Un administrador de sede SHALL ver las membresías (staff y socios) de sus sedes y MUST NO ver las de otras sedes. El Jefe de Administradores SHALL ver las de toda la cadena.

#### Scenario: Admin de sede
- **WHEN** el administrador de la sede Centro consulta las membresías visibles
- **THEN** obtiene las de las personas con sede Centro y ninguna que tenga solo la sede Norte

#### Scenario: Jefe de Administradores
- **WHEN** el Jefe de Administradores de "Cadena Norte" consulta las membresías visibles
- **THEN** obtiene las de las sedes Centro y Norte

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
