## ADDED Requirements

### Requirement: Primera contraseña desde el mail de alta
Cuando la persona llega a `/recuperar-clave` desde el mail de alta, el panel SHALL presentar el recorrido como creación de la contraseña. Los textos MUST depender solo del link y no de si el email tiene cuenta. El mail del código MUST servir tanto para crear como para cambiar la contraseña.

#### Scenario: Llega desde el mail de alta
- **GIVEN** una persona sumada al equipo sin contraseña
- **WHEN** abre el link del mail de alta
- **THEN** ve «Creá tu contraseña»

#### Scenario: Olvidó su contraseña
- **WHEN** alguien entra con «Olvidé mi contraseña»
- **THEN** ve «Recuperá tu contraseña»
