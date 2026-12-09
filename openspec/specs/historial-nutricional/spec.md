# historial-nutricional Specification

## Purpose

Mostrar al socio cómo viene en la semana o el mes: las kcal de cada día contra la meta de ese día y el promedio de kcal y macros de los días que registró.

## Requirements

### Requirement: Semana y mes
Desde Nutrición, el socio SHALL poder abrir su historial por semana (de lunes a domingo) o por mes, ir a semanas o meses anteriores y volver al actual. MUST NOT poder ir a períodos posteriores al actual. Cada día MUST mostrar las kcal registradas contra la meta de ese día: la de entreno si ese día entrenó, la de descanso si no, o la única si no hay metas distintas. Tocar un día MUST abrir el diario de ese día.

#### Scenario: Semana actual
- **GIVEN** un socio con meta de 2000 kcal que registró 1800 el lunes y 2100 el martes
- **WHEN** abre el historial el martes
- **THEN** ve el lunes con 1800 de 2000 y el martes con 2100 de 2000

#### Scenario: Meta según el entreno
- **GIVEN** un socio con meta de 2400 kcal para entreno y 2000 para descanso que entrenó el miércoles
- **WHEN** mira esa semana
- **THEN** el miércoles se compara contra 2400 y los demás días contra 2000

#### Scenario: Período siguiente
- **WHEN** está en la semana actual
- **THEN** la acción de ir a la semana siguiente no está disponible

#### Scenario: Abrir un día
- **WHEN** toca el martes
- **THEN** se abre el diario del martes

### Requirement: Promedios
El historial SHALL mostrar el promedio diario de kcal, proteínas, carbohidratos y grasas del período y la meta promedio de esos días. El promedio MUST contar solo los días con al menos un ítem registrado, y la pantalla MUST mostrar cuántos días tienen registro sobre los días del período transcurridos.

#### Scenario: Días sin registro
- **GIVEN** una semana en la que el socio registró 1800, 2000 y 2200 kcal en 3 de 7 días
- **WHEN** mira esa semana
- **THEN** ve un promedio de 2000 kcal y "3 de 7 días con registro"

#### Scenario: Semana en curso
- **GIVEN** que hoy es miércoles y el socio registró los 3 días
- **WHEN** mira la semana actual
- **THEN** ve "3 de 3 días con registro"

#### Scenario: Sin registros
- **WHEN** el período no tiene ningún día con registro
- **THEN** ve que no hay registros en ese período, sin promedios

### Requirement: Sin conexión en el historial
Sin conexión, el historial SHALL avisarlo y ofrecer reintentar.

#### Scenario: Abrir sin conexión
- **WHEN** el socio abre el historial sin conexión
- **THEN** ve el aviso y la acción de reintentar
