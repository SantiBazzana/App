## MODIFIED Requirements

### Requirement: Marca de la cadena desde la bienvenida
La app SHALL mostrar el nombre y el color de su cadena desde la bienvenida, antes de iniciar sesión. Si la cadena cambia su color (desde la plataforma o desde el panel), la app MUST usar el color nuevo después de iniciar sesión o al volver a primer plano, sin publicar otra versión ni cerrar sesión.

#### Scenario: Bienvenida con la marca
- **WHEN** alguien abre la app de "Cadena Norte" sin sesión
- **THEN** ve el nombre de la app de "Cadena Norte" y su color de acento

#### Scenario: Color actualizado
- **GIVEN** "Cadena Norte" cambió su color de acento en la plataforma
- **WHEN** un socio inicia sesión en la app
- **THEN** la app usa el color nuevo

#### Scenario: Color cambiado con la app abierta
- **GIVEN** un socio con la sesión iniciada y la app en segundo plano
- **WHEN** el Jefe de "Cadena Norte" cambia el acento desde el panel y el socio vuelve a la app
- **THEN** la app usa el color nuevo sin cerrar sesión
