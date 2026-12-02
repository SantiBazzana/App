## ADDED Requirements

### Requirement: El entrenador ve los ejercicios personales de un entrenamiento compartido
El sistema SHALL permitir que un entrenador lea un ejercicio personal de un socio cuando ese ejercicio aparece en un entrenamiento que el entrenador puede ver. Fuera de ese caso, el ejercicio personal MUST seguir siendo visible solo para su dueño.

#### Scenario: Entrenamiento compartido con un ejercicio personal
- **GIVEN** un socio de "Cadena Norte" que comparte sus datos con su entrenadora y tiene el ejercicio personal "Remo con banda en casa"
- **AND** un entrenamiento visible para su entrenadora que usa ese ejercicio
- **WHEN** la entrenadora consulta los ejercicios de ese entrenamiento
- **THEN** ve "Remo con banda en casa"

#### Scenario: Ejercicio personal fuera de un entrenamiento compartido
- **GIVEN** un socio con el ejercicio personal "Remo con banda en casa" que no aparece en ningún entrenamiento visible para su entrenadora
- **WHEN** la entrenadora busca ejercicios
- **THEN** no ve "Remo con banda en casa"
