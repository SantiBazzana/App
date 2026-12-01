## MODIFIED Requirements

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
