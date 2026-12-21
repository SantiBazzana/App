## MODIFIED Requirements

### Requirement: Entrada a Social desde Perfil
La barra inferior SHALL tener una pestaña «Social», visible para todos los socios con sesión. Sin perfil social activo, MUST mostrar la activación; con perfil activo, MUST mostrar el feed con accesos a buscar, seguidores, siguiendo y ajustes. Perfil MUST NOT tener una fila «Social». Las pantallas internas de Social MUST abrirse encima de las pestañas y su acción de volver MUST llevar a la pestaña Social. Sin conexión, Social MUST mostrar el aviso de sin conexión y no permitir acciones.

#### Scenario: Sin activar
- **WHEN** un socio sin perfil social toca la pestaña «Social»
- **THEN** ve la explicación de qué es, qué ven los demás y qué nunca se comparte, con el botón para activarlo

#### Scenario: Perfil ya no tiene la fila
- **WHEN** el socio abre la pestaña Perfil
- **THEN** no ve una fila «Social»

#### Scenario: Volver desde una pantalla interna
- **GIVEN** el socio abrió «Buscar» desde la pestaña Social
- **WHEN** toca volver
- **THEN** vuelve a la pestaña Social con la barra visible

#### Scenario: Sin conexión
- **GIVEN** el teléfono está sin red
- **WHEN** el socio abre la pestaña Social
- **THEN** ve el aviso de sin conexión y ningún botón de acción
