## MODIFIED Requirements

### Requirement: Detalle de la rutina
Al tocar una rutina, la app SHALL mostrar su nombre, notas y ejercicios en orden con sus objetivos, el peso en la unidad del socio y las superseries marcadas. Un ejercicio borrado de la biblioteca MUST verse marcado. "Empezar rutina" SHALL empezar una sesión con los ejercicios y las series objetivo de la rutina.

#### Scenario: Rutina con superserie
- **WHEN** el socio abre "Cuerpo completo para principiantes"
- **THEN** ve "Curl de bíceps con mancuernas" y "Plancha" unidos como superserie

#### Scenario: Peso en libras
- **GIVEN** un socio que eligió libras
- **WHEN** abre una rutina con un objetivo de 60 kg
- **THEN** ve 132,3 lb

#### Scenario: Empezar la rutina
- **GIVEN** la rutina "Torso" con "Press de banca" (3 series objetivo)
- **WHEN** el socio toca "Empezar rutina"
- **THEN** se abre la sesión con "Press de banca" y 3 series

## ADDED Requirements

### Requirement: Detalle de la rutina sin conexión
Sin conexión, el detalle SHALL mostrarse con la rutina guardada en el teléfono, con un aviso de que es la última versión guardada, y "Empezar rutina" SHALL funcionar igual. Si la rutina no está guardada en el teléfono, la app SHALL decir que hace falta conexión para abrirla la primera vez.

#### Scenario: Empezar una rutina sin conexión
- **GIVEN** un socio que abrió "Piernas" con conexión
- **WHEN** sin conexión abre "Piernas" y toca "Empezar rutina"
- **THEN** ve el detalle guardado y la sesión arranca con sus ejercicios y series objetivo

#### Scenario: Rutina nunca abierta, sin conexión
- **GIVEN** un socio sin conexión con una rutina que nunca abrió en ese teléfono
- **WHEN** la toca
- **THEN** la app dice que hace falta conexión para abrirla la primera vez
