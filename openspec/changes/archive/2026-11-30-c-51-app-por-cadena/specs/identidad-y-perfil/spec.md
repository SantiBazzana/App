## MODIFIED Requirements

### Requirement: Perfil creado al registrarse
El sistema SHALL crear la cuenta de una persona automáticamente cuando se registra, vinculada 1 a 1 con su usuario y sin datos personales. Cuando la persona recibe su primera membresía activa en una cadena, el sistema SHALL crear su perfil en esa cadena con valores por defecto: unidad de peso en kilos, tema oscuro y tamaño de texto normal.

#### Scenario: Registro nuevo
- **WHEN** una persona se registra con email y contraseña
- **THEN** existe su cuenta, sin perfiles de cadena y sin membresías

#### Scenario: Primera membresía en una cadena
- **GIVEN** una persona registrada sin membresías
- **WHEN** se da de alta como socia de "Cadena Norte"
- **THEN** existe su perfil en "Cadena Norte" con unidad de peso en kilos, tema oscuro y tamaño de texto normal

#### Scenario: Segunda cadena
- **GIVEN** una socia de "Cadena Norte" con su perfil cargado en esa cadena
- **WHEN** se da de alta como socia de "Cadena Sur"
- **THEN** su perfil en "Cadena Sur" se crea con los valores por defecto y el nombre con que se registró, sin copiar nada del de "Cadena Norte"

### Requirement: Perfil propio
El sistema SHALL permitir que cada persona lea y edite su propio perfil en cada cadena donde tiene membresía (nombre, apellido, fecha de nacimiento, sexo, altura y preferencias). MUST impedir que cambie campos reservados: la condición de superadministrador, la autorización del tutor y las fechas de alta.

#### Scenario: Edición de preferencias
- **WHEN** un socio cambia su unidad de peso a libras en su perfil de "Cadena Norte"
- **THEN** el cambio se guarda en ese perfil y su perfil de cualquier otra cadena no cambia

#### Scenario: Campo reservado
- **WHEN** un socio intenta cargar en su perfil la fecha de autorización del tutor
- **THEN** la operación no tiene efecto

### Requirement: Perfil ajeno restringido
El sistema MUST impedir que una persona lea el perfil completo de otra. El personal de una cadena (Jefe de Administradores, administrador de sede o entrenador) SHALL poder obtener solo el nombre y el apellido de las personas de su alcance, tomados del perfil de esa cadena, nunca fecha de nacimiento, sexo, altura ni preferencias.

#### Scenario: Socio consulta a otro socio
- **WHEN** un socio consulta directamente el perfil de otro socio de su misma cadena
- **THEN** no obtiene ninguna fila

#### Scenario: Administrador consulta a su personal
- **GIVEN** un administrador de la sede Centro
- **WHEN** pide la lista de personas de su alcance
- **THEN** obtiene el nombre y el apellido de los entrenadores y socios de la sede Centro, sin otros datos del perfil

## ADDED Requirements

### Requirement: Perfil aislado por cadena
El perfil de una persona en una cadena MUST ser invisible para cualquier otra cadena, aunque la persona sea miembro de las dos. Ni el staff ni la propia persona desde la app de otra cadena SHALL obtener datos de ese perfil.

#### Scenario: Staff de otra cadena
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur"
- **WHEN** el Jefe de Administradores de "Cadena Sur" pide las personas de su alcance
- **THEN** obtiene el nombre y el apellido cargados en el perfil de "Cadena Sur", nunca los de "Cadena Norte"

#### Scenario: Nombres distintos por cadena
- **GIVEN** una socia que cargó "Dolores" en "Cadena Norte" y "Lola" en "Cadena Sur"
- **WHEN** abre la app de cada cadena
- **THEN** ve "Dolores" en la de "Cadena Norte" y "Lola" en la de "Cadena Sur"
