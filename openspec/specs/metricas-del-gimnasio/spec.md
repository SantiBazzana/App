# metricas-del-gimnasio Specification

## Purpose

Define las métricas de uso que la administración de una cadena ve en el panel: qué se cuenta, cómo se calculan la actividad semanal, los horarios pico y la retención, quién las ve y qué datos quedan afuera.

## Requirements

### Requirement: Entrenamientos y socios que cuentan
Las métricas SHALL contar solo entrenamientos de socios de la cadena, terminados, no borrados y con al menos una serie completada que no sea de calentamiento, la misma regla de los desafíos. El día, la semana (de lunes a domingo) y la hora MUST salir del inicio del entrenamiento en la zona horaria de la cadena. Los entrenamientos de quien solo es parte del equipo MUST NOT contarse.

#### Scenario: Entrenamiento sin series
- **GIVEN** un socio que abrió un entrenamiento y lo terminó sin completar ninguna serie
- **WHEN** el Jefe abre Métricas
- **THEN** ese entrenamiento no suma en ningún número

#### Scenario: Domingo a la noche
- **GIVEN** "Cadena Norte" en la zona de Buenos Aires y un entrenamiento que empezó el domingo a las 22:30, ya lunes en UTC
- **WHEN** se calculan las métricas
- **THEN** suma en la semana que termina ese domingo y en la franja de 22 a 24

#### Scenario: Entrenador que entrena
- **GIVEN** un entrenador sin membresía de socio que registra sus entrenamientos
- **WHEN** se calculan las métricas
- **THEN** sus entrenamientos no suman

### Requirement: Uso por semana
El panel SHALL mostrar, para las últimas 12 semanas completas y la semana en curso, cuántos socios distintos entrenaron y cuántos entrenamientos hubo. La semana en curso MUST distinguirse de las completas. El panel SHALL destacar la última semana completa con el porcentaje de socios activos sobre los socios con membresía en esa semana, los entrenamientos por socio activo y la diferencia con la semana anterior.

#### Scenario: Última semana completa
- **GIVEN** 412 socios con membresía la semana pasada, de los que 184 entrenaron 478 veces
- **WHEN** el Jefe abre Métricas
- **THEN** ve 184 socios activos, "45 % de 412", 478 entrenamientos y "2,6 por socio activo"

#### Scenario: Dos entrenamientos de la misma persona
- **GIVEN** un socio que entrenó lunes y jueves
- **WHEN** se calcula esa semana
- **THEN** suma 1 socio activo y 2 entrenamientos

#### Scenario: Semana en curso
- **WHEN** el Jefe abre Métricas un miércoles
- **THEN** la semana en curso aparece marcada como incompleta y no se compara con la anterior

### Requirement: Horarios pico
El panel SHALL mostrar cuántos entrenamientos empiezan por semana, en promedio de las últimas 12 semanas completas, por cada día y franja de 2 horas, y destacar el horario con más entrenamientos. MUST aclarar que son entrenamientos registrados en la app y no personas en el gimnasio.

#### Scenario: Horario más usado
- **GIVEN** que los lunes de 18 a 20 empiezan más entrenamientos que en cualquier otra franja
- **WHEN** el Jefe abre Métricas
- **THEN** lee que el horario con más entrenamientos es "lunes de 18 a 20"

#### Scenario: Cadena con menos de 12 semanas
- **GIVEN** una cadena cuyo primer entrenamiento fue hace 3 semanas
- **WHEN** se calculan los horarios pico
- **THEN** el promedio se hace sobre las semanas completas transcurridas desde ese primer entrenamiento

### Requirement: Retención desde el alta
El panel SHALL mostrar la retención a 30, 60 y 90 días. Para N días, el grupo son los socios que se dieron de alta en los últimos 12 meses y ya cumplieron N días, y se cuentan como retenidos los que al día N seguían con la membresía activa y habían entrenado al menos una vez en los 14 días anteriores. Con menos de 5 socios en el grupo MUST mostrarse "Todavía no hay datos".

#### Scenario: Retenido
- **GIVEN** un socio que se dio de alta hace 40 días y entrenó el día 22
- **WHEN** se calcula la retención
- **THEN** cuenta como retenido a 30 días y no entra en los grupos de 60 ni de 90

#### Scenario: Dejó de entrenar
- **GIVEN** un socio que se dio de alta hace 70 días y entrenó por última vez el día 10
- **WHEN** se calcula la retención
- **THEN** no cuenta como retenido ni a 30 ni a 60 días

#### Scenario: De baja antes del día N
- **GIVEN** un socio que entrenó el día 25 y se dio de baja el día 28
- **WHEN** se calcula la retención a 30 días
- **THEN** está en el grupo y no cuenta como retenido

#### Scenario: Cadena nueva
- **GIVEN** una cadena que empezó hace 45 días
- **WHEN** el Jefe abre Métricas
- **THEN** ve la retención a 30 días, y "Todavía no hay datos" a 60 y 90

### Requirement: Alcance de las métricas
Las métricas SHALL verlas el Jefe de Administradores, de toda la cadena o de una sede que elija, y el administrador de sede, solo de sus sedes. Un socio pertenece a las sedes que tiene como habituales, sin importar en cuál entrenó. Entrenadores, socios, superadministrador y personas de otra cadena MUST recibir `SIN_PERMISO`.

#### Scenario: Admin de sede
- **GIVEN** la admin de la sede Centro
- **WHEN** abre Métricas
- **THEN** los números son solo de los socios de Centro

#### Scenario: Sede ajena por la API
- **WHEN** la admin de Centro pide las métricas de la sede Norte
- **THEN** la operación se rechaza con `SIN_PERMISO`

#### Scenario: Otra cadena por la API
- **WHEN** la Jefa de "Cadena Sur" pide las métricas de "Cadena Norte"
- **THEN** la operación se rechaza con `SIN_PERMISO`

#### Scenario: Entrenador
- **WHEN** un entrenador abre la página de Métricas o llama a la función
- **THEN** la página responde 403 y la función se rechaza con `SIN_PERMISO`

#### Scenario: Socio con dos sedes
- **GIVEN** un socio con Centro y Norte como sedes habituales
- **WHEN** el Jefe ve toda la cadena
- **THEN** ese socio se cuenta una sola vez

### Requirement: Métricas sin datos de personas
La respuesta de las métricas MUST contener solo cantidades agregadas: sin nombres, emails ni identificadores de socios, y sin nada de alimentación, ni siquiera agregado (RN-GI-04). Con menos de 5 socios activos en el alcance pedido, MUST NOT devolver métricas de uso ni de horarios ni de retención, y el panel SHALL explicar por qué.

#### Scenario: Sede con pocos socios
- **GIVEN** una sede con 3 socios activos
- **WHEN** su admin abre Métricas
- **THEN** ve que hacen falta al menos 5 socios activos, y la respuesta del servidor no trae los números

#### Scenario: Registro de comidas
- **GIVEN** un socio que registró comidas y no entrenó
- **WHEN** se calculan las métricas
- **THEN** ningún número cambia por sus comidas y la respuesta no menciona alimentación
