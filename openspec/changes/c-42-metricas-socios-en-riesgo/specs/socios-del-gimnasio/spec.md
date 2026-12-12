## ADDED Requirements

### Requirement: Fecha de alta al volver
Cuando un socio dado de baja vuelve con una invitación, su membresía SHALL quedar activa con la fecha de ese día como alta. El panel MUST mostrar esa fecha, y el riesgo de abandono y la retención MUST contarse desde ella.

#### Scenario: Vuelve después de un año
- **GIVEN** un socio de baja que había entrado hace dos años y no entrena hace uno
- **WHEN** canjea hoy una invitación nueva
- **THEN** figura activo con alta de hoy, conserva sus datos anteriores y no aparece en riesgo

#### Scenario: Ya era socio
- **GIVEN** un socio activo
- **WHEN** abre otra invitación de la misma cadena
- **THEN** su fecha de alta no cambia
