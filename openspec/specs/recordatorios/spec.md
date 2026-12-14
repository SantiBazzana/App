# recordatorios Specification

## Purpose

TBD - created by archiving change c-43-push-avisos-recordatorios-resumen. Update Purpose after archive.

## Requirements

### Requirement: Recordatorio de entrenar
El socio SHALL poder activar un recordatorio de entrenar eligiendo días de la semana y una hora. La app MUST programarlo en el teléfono, sin pasar por el servidor, y MUST funcionar sin conexión. Al terminar un entrenamiento, el recordatorio de ese día MUST cancelarse. Está apagado por defecto.

#### Scenario: Lunes, miércoles y viernes a las 18
- **WHEN** el socio activa el recordatorio para lunes, miércoles y viernes a las 18:00
- **THEN** el teléfono le avisa esos días a esa hora, aun sin conexión

#### Scenario: Ya entrenó
- **GIVEN** un recordatorio para hoy a las 18:00
- **WHEN** el socio termina un entrenamiento a las 10:00
- **THEN** hoy no recibe el recordatorio, y el próximo día elegido sí

### Requirement: Recordatorio de registrar comidas
El socio SHALL poder activar recordatorios de registrar comidas en hasta 3 horarios por día, programados en el teléfono. Está apagado por defecto.

#### Scenario: Cuarto horario
- **WHEN** el socio intenta agregar un cuarto horario
- **THEN** la app no lo permite y explica que son hasta 3

### Requirement: Permiso del sistema para recordatorios
Al activar un recordatorio sin el permiso de notificaciones, la app SHALL pedirlo. Si está denegado, MUST mostrar que los recordatorios no van a sonar y un acceso a los ajustes del teléfono, y MUST NO dar el recordatorio por activo en silencio.

#### Scenario: Permiso denegado
- **GIVEN** un socio que denegó las notificaciones
- **WHEN** activa el recordatorio de entrenar
- **THEN** la app le explica que no va a sonar y le ofrece abrir los ajustes

### Requirement: Recordatorios fuera de la base
La configuración de los recordatorios MUST guardarse solo en el teléfono: la base MUST NO guardar los días ni los horarios del socio.

#### Scenario: Reinstalar la app
- **WHEN** el socio reinstala la app
- **THEN** sus recordatorios aparecen apagados y puede volver a activarlos
