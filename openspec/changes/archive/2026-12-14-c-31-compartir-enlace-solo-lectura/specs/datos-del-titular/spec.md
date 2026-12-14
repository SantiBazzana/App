# datos-del-titular

## ADDED Requirements

### Requirement: Enlaces compartidos entre los datos del titular
La exportación de datos SHALL incluir los enlaces creados (alcance, fechas y aperturas, nunca el token ni su hash), y el borrado de la cuenta SHALL eliminarlos.

#### Scenario: Borrar la cuenta
- **GIVEN** un socio con un enlace vigente
- **WHEN** borra su cuenta
- **THEN** el enlace deja de funcionar y no quedan registros suyos
