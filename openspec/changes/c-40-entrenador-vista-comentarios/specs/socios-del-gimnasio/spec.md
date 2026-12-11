## MODIFIED Requirements

### Requirement: Socios visibles para el entrenador en el panel
El entrenador SHALL ver en Socios, solo para leer, los socios de sus sedes que le dieron el consentimiento de compartir su progreso, con nombre, sedes y la fecha de su último entrenamiento visible, ordenados del que entrenó más recientemente al que hace más que no entrena. Cada socio SHALL abrir su ficha de seguimiento. MUST NO ver emails, socios sin consentimiento, socios de baja ni acciones de invitar o dar de baja.

#### Scenario: Entrenadora
- **WHEN** la entrenadora de Centro abre Socios
- **THEN** ve solo a quienes le comparten su progreso, sin email y sin botones de gestión

#### Scenario: Entrenador intenta dar de baja
- **WHEN** un entrenador llama a la acción de baja de un socio
- **THEN** la operación se rechaza con `SIN_PERMISO` y nada cambia

#### Scenario: Última actividad visible
- **GIVEN** una socia que entrenó ayer con un entrenamiento no visible y hace una semana con uno visible
- **WHEN** la entrenadora de Centro abre Socios
- **THEN** ve como último entrenamiento el de hace una semana

#### Scenario: Abrir la ficha
- **WHEN** la entrenadora toca a una socia de la lista
- **THEN** se abre la ficha de seguimiento de esa socia

#### Scenario: La entrenadora que también es socia
- **GIVEN** una entrenadora de Centro que también es socia de Centro y comparte sus entrenamientos
- **WHEN** abre Socios
- **THEN** no se ve a sí misma en la lista
