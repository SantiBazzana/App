## MODIFIED Requirements

### Requirement: Rutinas y ejercicios disponibles sin conexión
Las rutinas del socio (propias y asignadas) y los ejercicios que usan SHALL guardarse en el teléfono cuando la app los trae con conexión, incluidos el músculo principal y los secundarios de cada ejercicio, y la sesión SHALL poder usarlos sin conexión. Un dato guardado que no cumple el formato esperado MUST descartarse.

#### Scenario: Empezar una rutina sin conexión
- **GIVEN** un socio que abrió la app con conexión, con la rutina "Piernas" asignada
- **WHEN** sin conexión empieza "Piernas"
- **THEN** la sesión arranca con los ejercicios y las series objetivo de la rutina

#### Scenario: Músculos trabajados sin conexión
- **GIVEN** un socio que abrió la app con conexión y tiene guardado el press de banca, con principal pecho y secundario tríceps
- **WHEN** sin conexión termina una sesión con press de banca
- **THEN** el resumen muestra pecho y tríceps como músculos trabajados

#### Scenario: Ejercicio guardado antes de este cambio
- **GIVEN** un ejercicio guardado en el teléfono sin los músculos secundarios
- **WHEN** el socio termina una sesión sin conexión con ese ejercicio
- **THEN** el resumen muestra su músculo principal
- **AND** los secundarios se completan la próxima vez que la app trae el ejercicio con conexión

## ADDED Requirements

### Requirement: Récords nuevos después de sincronizar
Cuando el servidor confirma la sincronización de un entrenamiento, los récords nuevos que devuelve SHALL guardarse en el teléfono con ese entrenamiento. Si el resumen está abierto, MUST mostrarlos sin que el socio haga nada.

#### Scenario: Sincroniza con el resumen abierto
- **GIVEN** un socio que terminó sin conexión y tiene el resumen abierto
- **WHEN** vuelve la conexión y el entrenamiento se sincroniza con un récord nuevo de peso en sentadilla
- **THEN** el resumen muestra ese récord
