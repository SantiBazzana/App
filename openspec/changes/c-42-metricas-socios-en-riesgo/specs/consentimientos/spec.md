## ADDED Requirements

### Requirement: La política de privacidad dice qué ve el gimnasio
La política de privacidad vigente SHALL decir qué datos de cada socio ve la administración del gimnasio: nombre, email, sedes, fechas de alta y baja, y la fecha del último entrenamiento. También SHALL decir para qué se usa esa fecha y qué no ve: el contenido de los entrenamientos, la alimentación, las medidas ni las fotos. Si cambia lo que el gimnasio ve de cada persona, MUST publicarse una versión nueva.

#### Scenario: Lista de socios en riesgo
- **WHEN** un socio lee la política de privacidad vigente en la app o en `/privacidad`
- **THEN** encuentra que el gimnasio ve la fecha de su último entrenamiento para acompañarlo si deja de ir, y que no ve qué entrenó ni qué come

#### Scenario: Socio que aceptó la versión anterior
- **GIVEN** un socio que aceptó la política que decía "sin datos de cada persona"
- **WHEN** abre la app después de la actualización
- **THEN** se le pide aceptar la versión nueva antes de seguir
