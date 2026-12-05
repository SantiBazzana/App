# metricas-de-entrenamiento Specification

## Purpose
Define cómo se calculan las métricas de entrenamiento (volumen, 1RM estimado, distribución muscular y racha) a partir de las series registradas, con un único resultado válido para la app, el panel y el servidor.

## Requirements

### Requirement: Series que cuentan para las métricas
El sistema SHALL considerar para volumen, 1RM y distribución muscular solo las series marcadas como completadas y que no sean de calentamiento. Las series normales, al fallo y drop set cuentan igual.

#### Scenario: Calentamiento excluido
- **GIVEN** una serie de calentamiento completada de 40 kg × 12
- **WHEN** se calcula el volumen del entrenamiento
- **THEN** esa serie no suma volumen

#### Scenario: Serie no completada excluida
- **GIVEN** una serie normal de 60 kg × 10 sin marcar como completada
- **WHEN** se calcula el volumen
- **THEN** esa serie no suma volumen

#### Scenario: Drop set cuenta
- **GIVEN** una serie drop set completada de 40 kg × 8
- **WHEN** se calcula el volumen
- **THEN** suma 320 kg

### Requirement: Volumen de series con peso
El sistema SHALL calcular el volumen de una serie como kilos efectivos × repeticiones. Para los tipos "peso y repeticiones" y "duración y peso", los kilos efectivos son los kilos cargados. Los tipos sin repeticiones no suman volumen.

#### Scenario: Peso y repeticiones
- **GIVEN** una serie completada de 60 kg × 10
- **WHEN** se calcula su volumen
- **THEN** el resultado es 600 kg

#### Scenario: Volumen de un entrenamiento
- **GIVEN** series completadas de 60 kg × 10, 60 kg × 8 y 50 kg × 10
- **WHEN** se calcula el volumen total
- **THEN** el resultado es 1580 kg

#### Scenario: Ejercicios de duración o distancia
- **GIVEN** una serie completada de "distancia y duración" (5 km en 30 min)
- **WHEN** se calcula el volumen
- **THEN** la serie no suma volumen

### Requirement: Volumen de ejercicios con peso corporal
Para los tipos con peso corporal, el sistema SHALL usar el peso corporal registrado del socio: solo peso corporal = peso; con lastre = peso + lastre; asistido = peso − asistencia, con mínimo 0. Si no hay peso corporal registrado, la serie no suma volumen y el resultado lo informa.

#### Scenario: Dominadas con peso corporal
- **GIVEN** un socio de 80 kg y una serie completada de 10 dominadas
- **WHEN** se calcula su volumen
- **THEN** el resultado es 800 kg

#### Scenario: Fondos con lastre
- **GIVEN** un socio de 80 kg y una serie completada de 5 fondos con 20 kg de lastre
- **WHEN** se calcula su volumen
- **THEN** el resultado es 500 kg

#### Scenario: Dominada asistida
- **GIVEN** un socio de 80 kg y una serie completada de 8 dominadas con 30 kg de asistencia
- **WHEN** se calcula su volumen
- **THEN** el resultado es 400 kg

#### Scenario: Asistencia mayor que el peso
- **GIVEN** un socio de 60 kg y una serie asistida con 70 kg de asistencia
- **WHEN** se calcula su volumen
- **THEN** el resultado es 0 kg

#### Scenario: Sin peso corporal registrado
- **GIVEN** un socio sin peso corporal registrado y una serie completada de 10 dominadas
- **WHEN** se calcula el volumen del entrenamiento
- **THEN** la serie no suma volumen y el resultado indica que se excluyeron series por falta de peso corporal

### Requirement: 1RM estimado
El sistema SHALL estimar la repetición máxima con la fórmula de Epley, peso × (1 + reps / 30), usando los kilos efectivos de la serie, redondeada a un decimal. Con 1 repetición el 1RM es el peso. No se estima para más de 12 repeticiones, sin repeticiones o con kilos efectivos en 0.

#### Scenario: Estimación estándar
- **WHEN** se estima el 1RM de una serie de 100 kg × 5
- **THEN** el resultado es 116,7 kg

#### Scenario: Una repetición
- **WHEN** se estima el 1RM de una serie de 120 kg × 1
- **THEN** el resultado es 120 kg

#### Scenario: Más de 12 repeticiones
- **WHEN** se estima el 1RM de una serie de 50 kg × 15
- **THEN** no hay estimación

#### Scenario: Mejor 1RM de un ejercicio
- **GIVEN** series completadas de 100 kg × 5 y 110 kg × 2 del mismo ejercicio
- **WHEN** se calcula el mejor 1RM estimado
- **THEN** el resultado es 117,3 kg

### Requirement: Distribución de series por músculo
El sistema SHALL repartir cada serie que cuenta como 1 serie para el músculo primario del ejercicio y 0,5 para cada músculo secundario.

#### Scenario: Primario y secundarios
- **GIVEN** 3 series completadas de press de banca (primario pecho; secundarios tríceps y hombros)
- **WHEN** se calcula la distribución
- **THEN** pecho suma 3, tríceps 1,5 y hombros 1,5

#### Scenario: Suma entre ejercicios
- **GIVEN** 3 series de press de banca (secundario tríceps) y 2 series de fondos (primario tríceps)
- **WHEN** se calcula la distribución
- **THEN** tríceps suma 3,5

### Requirement: Racha semanal
El sistema SHALL contar la racha como la cantidad de semanas consecutivas, de lunes a domingo en la zona horaria del socio, con al menos un entrenamiento. Si la semana en curso todavía no tiene entrenamientos, no corta la racha: se cuenta hasta la semana anterior.

#### Scenario: Racha con la semana actual entrenada
- **GIVEN** entrenamientos en la semana actual y en las 2 semanas anteriores
- **WHEN** se calcula la racha
- **THEN** el resultado es 3

#### Scenario: Semana actual todavía sin entrenar
- **GIVEN** entrenamientos en las 4 semanas anteriores y ninguno en la semana actual
- **WHEN** se calcula la racha
- **THEN** el resultado es 4

#### Scenario: Semana salteada
- **GIVEN** entrenamientos en la semana actual, ninguno en la anterior y entrenamientos en las 3 previas
- **WHEN** se calcula la racha
- **THEN** el resultado es 1

#### Scenario: Borde de domingo a la noche
- **GIVEN** un socio en zona America/Argentina/Buenos_Aires y un entrenamiento el domingo a las 23:30 hora local (lunes 02:30 UTC)
- **WHEN** se calcula la semana de ese entrenamiento
- **THEN** cuenta para la semana que termina ese domingo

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
