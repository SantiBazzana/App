## ADDED Requirements

### Requirement: Limpieza de fotos huérfanas
El sistema SHALL borrar periódicamente (al menos una vez por día) las fotos de ejercicios personales que ningún ejercicio no borrado usa y que se subieron hace más de 24 horas. MUST NOT borrar una foto que use algún ejercicio no borrado, aunque sea una copia de otro.

#### Scenario: Foto subida y nunca guardada
- **GIVEN** una foto subida hace más de 24 horas que ningún ejercicio usa
- **WHEN** corre la limpieza
- **THEN** la foto se borra

#### Scenario: Foto recién subida
- **GIVEN** una foto subida hace menos de 24 horas que todavía ningún ejercicio usa
- **WHEN** corre la limpieza
- **THEN** la foto se conserva

#### Scenario: Foto de un ejercicio borrado
- **GIVEN** una foto que solo usaba un ejercicio que se borró
- **WHEN** corre la limpieza
- **THEN** la foto se borra

#### Scenario: Foto compartida por una copia
- **GIVEN** una foto cuyo ejercicio original se borró pero que usa una copia no borrada
- **WHEN** corre la limpieza
- **THEN** la foto se conserva

#### Scenario: Llamada sin la clave de la tarea
- **WHEN** alguien llama a la limpieza sin la clave de la tarea programada
- **THEN** el sistema la rechaza y no borra nada
