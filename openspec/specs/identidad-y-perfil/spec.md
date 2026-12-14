# identidad-y-perfil Specification

## Purpose
Define el perfil de cada persona registrada, qué datos propios puede ver y editar, qué ve el personal del gimnasio de las personas a su cargo y qué información viaja en la sesión.

## Requirements

### Requirement: Perfil creado al registrarse
El sistema SHALL crear la cuenta de una persona automáticamente cuando se registra, vinculada 1 a 1 con su usuario y sin datos personales. Cuando la persona recibe su primera membresía activa en una cadena, el sistema SHALL crear su perfil en esa cadena con valores por defecto (unidad de peso en kilos, tema oscuro y tamaño de texto normal) y con el nombre, el apellido, la fecha de nacimiento y el sexo que cargó al registrarse, si son válidos.

#### Scenario: Registro nuevo
- **WHEN** una persona se registra con email y contraseña
- **THEN** existe su cuenta, sin perfiles de cadena y sin membresías

#### Scenario: Primera membresía en una cadena
- **GIVEN** una persona registrada sin membresías, que cargó fecha de nacimiento 1996-01-15 y sexo femenino
- **WHEN** se da de alta como socia de "Cadena Norte"
- **THEN** existe su perfil en "Cadena Norte" con unidad de peso en kilos, tema oscuro, tamaño de texto normal, fecha de nacimiento 1996-01-15 y sexo femenino

#### Scenario: Segunda cadena
- **GIVEN** una socia de "Cadena Norte" con su perfil cargado en esa cadena
- **WHEN** se da de alta como socia de "Cadena Sur"
- **THEN** su perfil en "Cadena Sur" se crea con los valores por defecto y el nombre con que se registró, sin copiar nada del de "Cadena Norte"

#### Scenario: Datos del registro inválidos
- **GIVEN** una persona cuyo registro trae una fecha de nacimiento con formato inválido y un sexo inexistente
- **WHEN** se da de alta como socia de "Cadena Norte"
- **THEN** su perfil se crea igual, con esos dos datos vacíos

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

### Requirement: Perfil ajeno restringido
El sistema MUST impedir que una persona lea el perfil completo de otra. El personal de una cadena (Jefe de Administradores, administrador de sede o entrenador) SHALL poder obtener solo el nombre y el apellido de las personas de su alcance, tomados del perfil de esa cadena, nunca fecha de nacimiento, sexo, altura ni preferencias.

#### Scenario: Socio consulta a otro socio
- **WHEN** un socio consulta directamente el perfil de otro socio de su misma cadena
- **THEN** no obtiene ninguna fila

#### Scenario: Administrador consulta a su personal
- **GIVEN** un administrador de la sede Centro
- **WHEN** pide la lista de personas de su alcance
- **THEN** obtiene el nombre y el apellido de los entrenadores y socios de la sede Centro, sin otros datos del perfil

### Requirement: Datos de sesión no autoritativos
El sistema SHALL incluir en el token de sesión las cadenas y los roles activos de la persona, para que la interfaz sepa qué mostrar. Las reglas de acceso MUST resolverse siempre consultando la base de datos y nunca confiar en esos datos del token, que pueden estar desactualizados hasta que la sesión se renueve.

#### Scenario: Rol revocado con token viejo
- **GIVEN** un entrenador al que el administrador acaba de dar de baja, con un token emitido antes de la baja
- **WHEN** consulta los socios de su sede antes de renovar la sesión
- **THEN** no obtiene ninguna fila

#### Scenario: Token con cadenas y roles
- **GIVEN** un socio de "Cadena Norte" que además es entrenador en la misma cadena
- **WHEN** inicia sesión
- **THEN** su token incluye "Cadena Norte" con los roles socio y entrenador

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
