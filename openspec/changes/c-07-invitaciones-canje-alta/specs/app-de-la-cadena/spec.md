## MODIFIED Requirements

### Requirement: Acceso solo para personas de la cadena
Si una persona inicia sesión y no tiene una membresía activa en la cadena de la app, la app SHALL mostrar que todavía no es parte de ese gimnasio, sin pestañas ni datos, y MUST permitirle cerrar sesión y canjear un código de invitación.

#### Scenario: Persona de otra cadena
- **GIVEN** un socio solo de "Cadena Sur"
- **WHEN** inicia sesión en la app de "Cadena Norte"
- **THEN** ve "Todavía no sos parte de Cadena Norte", la opción de canjear un código y la de cerrar sesión, sin pestañas

#### Scenario: Membresía dada de baja
- **GIVEN** un socio al que "Cadena Norte" le dio de baja la membresía
- **WHEN** abre la app de "Cadena Norte"
- **THEN** ve que no es parte del gimnasio y no ve sus datos
