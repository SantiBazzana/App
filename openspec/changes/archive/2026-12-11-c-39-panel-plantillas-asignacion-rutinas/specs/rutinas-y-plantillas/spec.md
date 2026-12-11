# Spec Delta

## ADDED Requirements

### Requirement: Asignar una plantilla a varios socios
El entrenador SHALL poder asignar en un solo paso una plantilla que puede leer, o una rutina para asignar suya, a varios socios. Por cada socio, una plantilla MUST copiarse a una rutina para asignar del entrenador, con sus ejercicios no borrados, orden, superseries y objetivos, que recuerde de qué rutina vino. Si algún socio no se puede asignar, MUST NO quedar ninguna rutina ni asignación creada.

#### Scenario: Asignar una plantilla del gimnasio a dos socios
- **WHEN** el entrenador asigna "Rutina de la casa" a dos socios que le comparten sus datos
- **THEN** se crean dos rutinas para asignar del entrenador que apuntan a "Rutina de la casa", cada una asignada a un socio

#### Scenario: Uno de los socios no se puede asignar
- **WHEN** el entrenador asigna una plantilla a un socio con consentimiento y a otro sin consentimiento
- **THEN** el sistema lo rechaza y no crea ninguna rutina ni asignación

#### Scenario: Plantilla de otra cadena
- **WHEN** un entrenador de "Cadena Sur" intenta asignar "Rutina de la casa" de "Cadena Norte"
- **THEN** el sistema lo rechaza como inexistente

### Requirement: Solo el entrenador asigna
El Jefe de Administradores y los administradores de sede MUST NO crear asignaciones ni asignar plantillas, salvo que además sean entrenadores de la cadena. SHALL poder leer las asignaciones de su alcance.

#### Scenario: Una administradora intenta asignar
- **WHEN** una administradora de sede que no es entrenadora intenta asignar una plantilla
- **THEN** el sistema lo rechaza

### Requirement: Guardar una rutina desde el panel
El sistema SHALL guardar en un solo paso el nombre, las notas y los ejercicios de una plantilla del gimnasio, o de una plantilla o rutina para asignar del entrenador, creándola si es nueva. Las del gimnasio las guardan solo el Jefe y los administradores de sede de esa cadena; las del entrenador, solo él. Ante un ejercicio inválido o no permitido, un cambio de tipo o la cadena suspendida, MUST rechazar todo sin cambiar la rutina.

#### Scenario: Administradora guarda una plantilla del gimnasio
- **WHEN** la administradora de la sede Centro guarda "Rutina de la casa" con dos ejercicios
- **THEN** la plantilla queda con esos dos ejercicios en ese orden

#### Scenario: Entrenador guarda una plantilla del gimnasio
- **WHEN** una entrenadora intenta guardar una plantilla del gimnasio
- **THEN** el sistema lo rechaza

#### Scenario: Ejercicio personal en una rutina del panel
- **WHEN** la entrenadora guarda una rutina con un ejercicio personal de un socio
- **THEN** el sistema lo rechaza y la rutina no cambia

### Requirement: Borrar una rutina para asignar
Cuando su entrenador borra una rutina para asignar, el sistema MUST marcarla como borrada y desactivar en el mismo paso sus asignaciones activas, con su fecha. Los socios MUST dejar de verla, y las copias que hayan hecho a "Mis rutinas" MUST NO cambiar.

#### Scenario: Borrar una rutina asignada
- **GIVEN** "Plan de Santiago · Semana 1" asignada a Santiago, que además la copió
- **WHEN** la entrenadora la borra
- **THEN** la asignación queda inactiva, Santiago deja de ver la rutina asignada y conserva su copia
