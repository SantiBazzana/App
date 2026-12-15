# consentimientos

## ADDED Requirements

### Requirement: La política de privacidad describe el informe PDF
La política de privacidad vigente SHALL decir que, con «Compartir con profesionales» activo, el socio puede generar un informe PDF de las fechas y secciones que elija, que el servidor no guarda copia del archivo y que, una vez enviado, el informe no se puede retirar. Al incorporarlo MUST publicarse una versión nueva, que se vuelve a aceptar.

#### Scenario: Lectura de la política
- **WHEN** un socio lee la política de privacidad vigente en la app o en `/privacidad`
- **THEN** encuentra qué incluye el informe PDF, que no se guarda copia en el servidor y que no se puede retirar una vez enviado

#### Scenario: Socio que aceptó la versión anterior
- **GIVEN** un socio que aceptó la versión de la política anterior al informe
- **WHEN** abre la app después de la actualización
- **THEN** se le pide aceptar la versión nueva antes de seguir
