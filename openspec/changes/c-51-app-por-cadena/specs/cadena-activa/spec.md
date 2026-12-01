## REMOVED Requirements

### Requirement: Elección de la cadena activa
**Reason**: cada app representa a una sola cadena (DD-13); la cadena sale de la configuración del build, no de una elección.
**Migration**: la cadena de la app la define el requirement "Una app por cadena" de `app-de-la-cadena`. Se borra la clave local de "última cadena usada".

### Requirement: Cambiar de gimnasio
**Reason**: el usuario decidió una app por cadena para dar exclusividad a cada gimnasio; la misma persona usa una app por cada cadena.
**Migration**: se quita la hoja "Cambiar de gimnasio" y su fila en Perfil. Una persona de dos cadenas instala las dos apps.

## MODIFIED Requirements

### Requirement: Sedes habituales en el perfil
Perfil SHALL mostrar las sedes habituales del socio en la cadena de la app.

#### Scenario: Socio con dos sedes
- **GIVEN** un socio de "Cadena Norte" con sedes habituales Centro y Norte
- **WHEN** abre Perfil en la app de "Cadena Norte"
- **THEN** ve "Centro" y "Norte" como sus sedes
