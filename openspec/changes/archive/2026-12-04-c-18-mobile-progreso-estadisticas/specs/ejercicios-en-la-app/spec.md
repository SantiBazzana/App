## ADDED Requirements

### Requirement: Tu historial con progreso
Cuando el socio tiene sesiones de un ejercicio en la cadena activa, la sección "Tu historial" de la ficha SHALL mostrar su progreso en ese ejercicio según `progreso-y-estadisticas`, en lugar del estado vacío.

#### Scenario: Ficha con historial
- **GIVEN** un socio que entrenó press de banca en 4 sesiones
- **WHEN** abre la ficha de "Press de banca"
- **THEN** "Tu historial" muestra sus mejores valores, el gráfico de evolución, los récords con fecha y las últimas sesiones

#### Scenario: Ficha sin historial
- **GIVEN** un socio que nunca entrenó remo con barra
- **WHEN** abre su ficha
- **THEN** "Tu historial" muestra el estado vacío
