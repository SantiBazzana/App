# navegacion-app-movil Specification

## Purpose
Define la estructura de navegación de la app del socio: la parte pública (bienvenida y acceso), las cuatro pestañas principales y lo que muestra cada una mientras todavía no hay datos.

## Requirements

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

### Requirement: Separación entre parte pública y parte con sesión
Sin sesión iniciada, la app SHALL mostrar solo la parte pública (bienvenida y acceso). MUST NO mostrar las pestañas ni datos del socio hasta que haya sesión.

#### Scenario: Sin sesión
- **WHEN** alguien abre la app sin haber iniciado sesión
- **THEN** ve la bienvenida y no la barra de pestañas

#### Scenario: Sesión cerrada
- **GIVEN** un socio en la pestaña Perfil
- **WHEN** cierra sesión
- **THEN** vuelve a la bienvenida y no puede volver atrás a las pestañas

### Requirement: Estados vacíos
Cada pestaña SHALL mostrar un estado vacío con un texto que explica qué va a aparecer ahí y, cuando corresponda, una acción principal, mientras sus funciones no existan o no haya datos.

#### Scenario: Entrenamiento sin rutinas
- **WHEN** un socio sin rutinas abre Entrenamiento
- **THEN** ve el mensaje de que todavía no tiene rutinas y el botón "Empezar entrenamiento vacío"

#### Scenario: Nutrición sin objetivos
- **WHEN** un socio sin objetivos nutricionales abre Nutrición
- **THEN** ve el mensaje para configurar sus objetivos y el botón "Configurar mis objetivos"

### Requirement: Textos en español rioplatense desde un solo lugar
Todos los textos visibles de la app SHALL salir del módulo de textos es-AR. Las etiquetas de los valores del dominio (roles, objetivos, unidades) MUST venir de `@app/shared`.

#### Scenario: Etiqueta de un rol
- **WHEN** el Perfil muestra que la persona es Jefa de Administradores
- **THEN** el texto mostrado es "Jefe de Administradores", tomado de las etiquetas compartidas
