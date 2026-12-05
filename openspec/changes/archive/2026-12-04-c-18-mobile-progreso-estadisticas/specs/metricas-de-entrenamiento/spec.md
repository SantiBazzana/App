## ADDED Requirements

### Requirement: Repeticiones de un entrenamiento
El sistema SHALL calcular las repeticiones de un entrenamiento como la suma de las repeticiones de sus series que cuentan. Las series sin repeticiones no suman.

#### Scenario: Suma de repeticiones
- **GIVEN** series completadas de 60 kg × 10 y 60 kg × 8, y una de calentamiento de 40 kg × 12
- **WHEN** se calculan las repeticiones del entrenamiento
- **THEN** el resultado es 18

### Requirement: Mejor serie de un ejercicio
El sistema SHALL elegir como mejor serie de un ejercicio, entre sus series que cuentan, la de mayor 1RM estimado. Si ninguna serie tiene 1RM estimado, SHALL elegir la de mayor volumen; si el tipo no suma volumen, la de más repeticiones, más duración o más distancia, según el tipo. Ante un empate SHALL quedar la más antigua.

#### Scenario: Por 1RM
- **GIVEN** series de 100 kg × 5 (1RM 116,7) y 90 kg × 10 (1RM 120)
- **WHEN** se elige la mejor serie
- **THEN** es 90 kg × 10

#### Scenario: Sin 1RM
- **GIVEN** series de 40 kg × 15 y 35 kg × 20
- **WHEN** se elige la mejor serie
- **THEN** es 35 kg × 20, por mayor volumen

#### Scenario: Empate
- **GIVEN** dos series de 100 kg × 5 en sesiones distintas
- **WHEN** se elige la mejor serie
- **THEN** queda la de la sesión más antigua

### Requirement: Métricas por sesión de un ejercicio
Para cada sesión que incluyó un ejercicio, el sistema SHALL calcular, sobre sus series que cuentan: mejor peso (kilos efectivos), mejor 1RM estimado, volumen, repeticiones totales y la mejor serie. Los valores que no aplican al tipo de ejercicio MUST quedar vacíos, no en cero.

#### Scenario: Sesión de press de banca
- **GIVEN** una sesión con 100 kg × 5, 100 kg × 5 y 90 kg × 8 de press de banca
- **WHEN** se calculan sus métricas
- **THEN** mejor peso 100 kg, 1RM 116,7 kg, volumen 1720 kg y 18 repeticiones

#### Scenario: Sesión de plancha
- **GIVEN** una sesión de plancha con 60 s y 45 s
- **WHEN** se calculan sus métricas
- **THEN** mejor peso, 1RM y volumen quedan vacíos

### Requirement: Métricas por semana local
El sistema SHALL agrupar los entrenamientos por semana local (lunes a domingo en la zona horaria del socio) y calcular por semana la duración total, el volumen total y las repeticiones totales, para una cantidad de semanas que termina en la semana en curso. Las semanas sin entrenamientos MUST incluirse con valores en cero.

#### Scenario: Trece semanas
- **GIVEN** entrenamientos solo en la semana en curso y hace 3 semanas
- **WHEN** se calculan las métricas de las últimas 13 semanas
- **THEN** hay 13 semanas, dos con valores y once en cero

#### Scenario: Domingo a la noche
- **GIVEN** un socio en America/Argentina/Buenos_Aires y un entrenamiento el domingo a las 23:30 hora local
- **WHEN** se agrupa por semana
- **THEN** cuenta en la semana que termina ese domingo
