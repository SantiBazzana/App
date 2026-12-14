# Spec Delta

## MODIFIED Requirements

### Requirement: Nutrición bloqueada para menores sin autorización
Si la fecha de nacimiento del perfil indica menos de 18 años y no hay autorización del tutor en ese gimnasio, la app MUST bloquear la nutrición y no permitir activar el consentimiento de registro nutricional, con un aviso de que hace falta la autorización de la madre, el padre o el tutor y la forma de pedirla (RN-AU-04).

#### Scenario: Socio menor
- **GIVEN** un socio de 15 años sin autorización del tutor
- **WHEN** abre Nutrición o intenta activar el registro nutricional en Privacidad
- **THEN** ve que necesita la autorización de su tutor, no puede activarlo y puede pedirla

## ADDED Requirements

### Requirement: Fecha de nacimiento para nutrición
La base MUST rechazar el consentimiento de registro nutricional de quien no tiene fecha de nacimiento en esa cadena. La app SHALL pedirla antes de activarlo.

#### Scenario: Perfil sin fecha
- **GIVEN** un socio sin fecha de nacimiento en su perfil
- **WHEN** quiere activar el registro nutricional
- **THEN** la app le pide la fecha y, si resulta menor, queda bloqueado

### Requirement: Privacidad de la autorización
La política de privacidad vigente SHALL decir qué datos del tutor se guardan y para qué, y que en la recepción el gimnasio ve nombre y fecha de nacimiento del menor que pide autorización.

#### Scenario: Versión nueva
- **WHEN** un socio que aceptó la versión anterior abre la app
- **THEN** se le pide aceptar la versión nueva
