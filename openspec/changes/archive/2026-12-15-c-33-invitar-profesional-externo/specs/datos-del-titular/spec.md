# datos-del-titular

## ADDED Requirements

### Requirement: Invitaciones y accesos de profesionales en la exportación y el borrado
La exportación del titular SHALL incluir sus invitaciones y accesos de profesionales (email invitado, secciones, fechas, estado, aperturas) sin tokens ni hashes. El borrado de cuenta MUST eliminar esas filas. Si quien borra su cuenta es un profesional, MUST eliminarse su identidad y sus accesos, y las metas que cargó MUST conservarse con origen «profesional» sin dato personal suyo.

#### Scenario: Exportar
- **GIVEN** un socio con un acceso vigente
- **WHEN** exporta sus datos
- **THEN** el archivo lista a quién invitó y qué compartió, sin tokens

#### Scenario: Un profesional borra su cuenta
- **GIVEN** un profesional que cargó metas de un socio
- **WHEN** borra su cuenta
- **THEN** el socio conserva sus metas y pierde la referencia a la persona
