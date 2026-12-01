# cadena-activa Specification

## Purpose
Define qué muestra la app del socio sobre la cadena a la que pertenece: sus sedes habituales. Desde C-51 cada app representa a una sola cadena (DD-13), así que ya no hay elección ni cambio de cadena; ver `app-de-la-cadena`.

## Requirements

### Requirement: Sedes habituales en el perfil
Perfil SHALL mostrar las sedes habituales del socio en la cadena de la app.

#### Scenario: Socio con dos sedes
- **GIVEN** un socio de "Cadena Norte" con sedes habituales Centro y Norte
- **WHEN** abre Perfil en la app de "Cadena Norte"
- **THEN** ve "Centro" y "Norte" como sus sedes
