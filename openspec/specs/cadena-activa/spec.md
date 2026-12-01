# cadena-activa Specification

## Purpose
Define cómo la app del socio elige, recuerda y cambia la cadena que muestra cuando una persona pertenece a una o más cadenas (modelo "una persona, una cadena activa", DD-11).

## Requirements

### Requirement: Elección de la cadena activa
Al iniciar, la app SHALL elegir como cadena activa la última que el socio usó en ese dispositivo, si sigue teniendo membresía activa en ella. Si no, MUST elegir la primera de sus cadenas activas en orden alfabético. Sin cadenas activas, no hay cadena activa.

#### Scenario: Una sola cadena
- **GIVEN** un socio solo de "Cadena Norte"
- **WHEN** abre la app
- **THEN** la cadena activa es "Cadena Norte", con su nombre y su color

#### Scenario: Última cadena usada
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur" que la última vez usó "Cadena Sur"
- **WHEN** abre la app
- **THEN** la cadena activa es "Cadena Sur"

#### Scenario: Membresía dada de baja
- **GIVEN** un socio cuya última cadena usada le dio de baja la membresía
- **WHEN** abre la app
- **THEN** la cadena activa pasa a otra de sus cadenas activas, o a ninguna si no tiene otra

### Requirement: Cambiar de gimnasio
Si la persona tiene membresía activa en más de una cadena, la app SHALL mostrar en Perfil la opción "Cambiar de gimnasio", que lista sus cadenas y permite elegir otra. Al cambiar, MUST actualizarse al instante el nombre y el color de la app. Con una sola cadena, la opción no aparece.

#### Scenario: Cambio entre cadenas
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur", con "Cadena Norte" activa
- **WHEN** elige "Cadena Sur" en "Cambiar de gimnasio"
- **THEN** la app pasa al nombre y al color de "Cadena Sur"

#### Scenario: Una sola cadena
- **GIVEN** un socio solo de "Cadena Norte"
- **WHEN** abre Perfil
- **THEN** no ve la opción "Cambiar de gimnasio"

### Requirement: Sedes habituales en el perfil
Perfil SHALL mostrar las sedes habituales del socio en la cadena activa.

#### Scenario: Socio con dos sedes
- **GIVEN** un socio de "Cadena Norte" con sedes habituales Centro y Norte
- **WHEN** abre Perfil
- **THEN** ve "Centro" y "Norte" como sus sedes
