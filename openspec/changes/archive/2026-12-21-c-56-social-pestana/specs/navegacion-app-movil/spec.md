## MODIFIED Requirements

### Requirement: Cuatro pestañas principales
Con sesión iniciada, la app SHALL mostrar una barra inferior con cinco pestañas en este orden: Inicio, Entrenamiento, Nutrición, Social y Perfil. Cada pestaña tiene ícono y texto, y la pestaña activa se distingue por el color de acento de la cadena activa. Los cinco textos MUST leerse completos, sin cortarse, en un teléfono de 360 px de ancho.

#### Scenario: Pestañas visibles
- **GIVEN** un socio con sesión iniciada
- **WHEN** abre la app
- **THEN** ve la barra con Inicio, Entrenamiento, Nutrición, Social y Perfil, con Inicio seleccionada

#### Scenario: Cambio de pestaña
- **WHEN** el socio toca Social
- **THEN** se muestra la pantalla de Social y esa pestaña queda resaltada con el acento

#### Scenario: Textos completos
- **GIVEN** un teléfono de 360 px de ancho
- **WHEN** el socio mira la barra
- **THEN** lee «Entrenamiento» y las demás etiquetas sin puntos suspensivos
