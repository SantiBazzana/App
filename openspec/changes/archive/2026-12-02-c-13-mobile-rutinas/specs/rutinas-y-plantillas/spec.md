## ADDED Requirements

### Requirement: Guardar la rutina completa
El sistema SHALL guardar en un solo paso el nombre, las notas y la lista completa de ejercicios de una rutina del socio, creándola si es nueva. Si algún ejercicio no es válido o no está permitido, MUST rechazar todo sin cambiar la rutina. Solo el dueño SHALL guardarla, con la cadena activa.

#### Scenario: Reemplazar los ejercicios
- **GIVEN** una rutina propia con tres ejercicios
- **WHEN** el socio la guarda con dos ejercicios en otro orden
- **THEN** la rutina queda con esos dos ejercicios en ese orden

#### Scenario: Un ejercicio inválido
- **WHEN** el socio guarda una rutina donde un ejercicio tiene el rango de 12 a 8 repeticiones
- **THEN** el sistema lo rechaza y la rutina no cambia

#### Scenario: Guardar una rutina asignada
- **WHEN** un socio intenta guardar cambios en una rutina que le asignaron
- **THEN** el sistema lo rechaza

### Requirement: Rutinas de la app con el nombre del entrenador
El sistema SHALL devolver, para una cadena, las rutinas no borradas que la persona puede ver, con la cantidad de ejercicios, un resumen y, en las rutinas de entrenador, su nombre y la inicial del apellido. El nombre MUST mostrarse solo a miembros activos de esa cadena.

#### Scenario: Rutina asignada con su entrenador
- **WHEN** Santiago pide sus rutinas de "Cadena Norte"
- **THEN** obtiene "Plan de Santiago · Semana 1" marcada como asignada, con el autor "Elena E."

#### Scenario: Otra cadena
- **WHEN** un socio de "Cadena Sur" pide las rutinas de "Cadena Norte"
- **THEN** no obtiene rutinas de esa cadena ni nombres de sus entrenadores
