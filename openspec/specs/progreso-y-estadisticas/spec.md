# progreso-y-estadisticas Specification

## Purpose

Muestra al socio cómo viene entrenando: la semana en Inicio; en Progreso, totales, racha, volumen, duración y repeticiones por semana, un calendario de días entrenados, el mapa muscular semanal y los ejercicios entrenados, con los datos del servidor y del teléfono sin duplicar, también sin conexión.

## Requirements

### Requirement: Esta semana en Inicio
La pestaña Inicio SHALL mostrar, para la semana local en curso (lunes a domingo), la cantidad de entrenamientos, las semanas de racha y el volumen, con la unidad de peso elegida por el socio. La tarjeta MUST llevar a la pantalla de Progreso.

#### Scenario: Semana con entrenamientos
- **GIVEN** un socio con 2 entrenamientos esta semana que suman 5400 kg y entrenamientos en las 3 semanas anteriores
- **WHEN** abre Inicio
- **THEN** la tarjeta muestra 2 entrenamientos, 4 semanas de racha y 5400 kg

#### Scenario: Unidad en libras
- **GIVEN** un socio que eligió libras y entrenó 1000 kg esta semana
- **WHEN** abre Inicio
- **THEN** el volumen se muestra en libras, convertido solo para mostrar

#### Scenario: Ir a Progreso
- **WHEN** el socio toca "Ver progreso"
- **THEN** se abre la pantalla de Progreso

### Requirement: Totales y racha
La pantalla de Progreso SHALL mostrar el total de entrenamientos terminados del socio en la cadena activa y la racha semanal calculada según `metricas-de-entrenamiento`.

#### Scenario: Totales
- **GIVEN** un socio con 37 entrenamientos terminados, uno de ellos borrado
- **WHEN** abre Progreso
- **THEN** ve 36 entrenamientos

#### Scenario: Entrenamiento en curso no cuenta
- **GIVEN** un socio con una sesión en curso
- **WHEN** abre Progreso
- **THEN** la sesión en curso no suma al total ni al gráfico

### Requirement: Gráfico semanal
La pantalla de Progreso SHALL mostrar un gráfico con un valor por semana local para la métrica elegida (Duración, Volumen o Repeticiones) y el período elegido (3 meses, 6 meses o 1 año). Las semanas sin entrenamientos MUST verse en cero. Debajo del gráfico SHALL mostrarse el total del período y el promedio semanal. El gráfico MUST tener una descripción accesible con esos valores.

#### Scenario: Valores por defecto
- **WHEN** el socio abre Progreso
- **THEN** el gráfico muestra Volumen de las últimas 13 semanas

#### Scenario: Cambiar métrica
- **GIVEN** un socio que entrenó 45 y 60 minutos esta semana
- **WHEN** elige Duración
- **THEN** la barra de esta semana vale 1 h 45 min

#### Scenario: Semana vacía
- **GIVEN** un socio que no entrenó hace dos semanas
- **WHEN** mira el gráfico
- **THEN** esa semana aparece en cero

### Requirement: Calendario de días entrenados
La pantalla de Progreso SHALL mostrar un calendario mensual, con semanas de lunes a domingo, que marca los días con al menos un entrenamiento en hora local. El socio SHALL poder ir a meses anteriores y, al tocar un día entrenado, ver la lista de sus entrenamientos con título, hora, duración y volumen.

#### Scenario: Día marcado en hora local
- **GIVEN** un socio en America/Argentina/Buenos_Aires que entrenó el martes a las 22:30 hora local (miércoles 01:30 UTC)
- **WHEN** mira el calendario
- **THEN** el día marcado es el martes

#### Scenario: Ver un día
- **GIVEN** un día con 2 entrenamientos
- **WHEN** el socio toca ese día
- **THEN** ve los 2 entrenamientos con título, hora, duración y volumen

### Requirement: Mapa muscular semanal
La pantalla de Progreso SHALL mostrar, para una semana local, las series por músculo calculadas según `metricas-de-entrenamiento` sobre una figura del cuerpo de frente y de espalda, coloreada por escalones según la cantidad de series. La misma información MUST estar disponible como lista de músculos con su cantidad de series. Los músculos sin región en la figura (cardio, cuerpo completo) SHALL aparecer solo en la lista. El socio SHALL poder ver semanas anteriores.

#### Scenario: Semana actual
- **GIVEN** esta semana 3 series de press de banca (primario pecho; secundarios tríceps y hombros)
- **WHEN** el socio mira el mapa muscular
- **THEN** pecho figura con 3 series, tríceps y hombros con 1,5, y las regiones se colorean según esos valores

#### Scenario: Semana sin entrenar
- **GIVEN** una semana sin entrenamientos
- **WHEN** el socio la mira
- **THEN** la figura se ve sin color y la lista dice que esa semana no hubo series

### Requirement: Ejercicios entrenados
La pantalla de Progreso SHALL listar los ejercicios que el socio entrenó en la cadena, del más reciente al más viejo, con la fecha de la última vez. Al tocar uno SHALL abrirse su ficha con el progreso.

#### Scenario: Abrir el progreso de un ejercicio
- **WHEN** el socio toca "Press de banca" en la lista
- **THEN** se abre la ficha de "Press de banca" con su progreso

### Requirement: Progreso por ejercicio
Para un ejercicio con historial, la app SHALL mostrar:
- los mejores valores: mejor peso, mejor serie y 1RM estimado, según corresponda al tipo de ejercicio;
- un gráfico de evolución por sesión, con selector entre mejor peso, 1RM estimado, volumen de la sesión y repeticiones totales, según el tipo;
- los récords personales con su fecha, tal como los guardó el servidor;
- las últimas sesiones con sus series que cuentan.

Los pesos MUST mostrarse en la unidad elegida por el socio.

#### Scenario: Ejercicio de peso y repeticiones
- **GIVEN** sesiones de press de banca con 100 kg × 5 y 110 kg × 2 como mejores series
- **WHEN** el socio abre el progreso
- **THEN** ve mejor peso 110 kg, 1RM estimado 117,3 kg y el récord de 1RM con su fecha

#### Scenario: Ejercicio de duración
- **GIVEN** un ejercicio de tipo duración (plancha)
- **WHEN** el socio abre el progreso
- **THEN** no ve peso ni 1RM, y el gráfico ofrece la mejor duración por sesión

#### Scenario: Récord pendiente de sincronizar
- **GIVEN** una sesión terminada sin conexión que todavía no se sincronizó
- **WHEN** el socio abre el progreso del ejercicio
- **THEN** la sesión aparece en la evolución y los récords se muestran como los confirmó el servidor la última vez

### Requirement: Progreso sin conexión
Sin conexión, Progreso, la tarjeta de Inicio y el progreso por ejercicio SHALL calcularse con los entrenamientos guardados en el teléfono y MUST avisar que se ve solo lo guardado en el teléfono. Con conexión, los entrenamientos pendientes de sincronizar MUST sumarse a los del servidor sin contarse dos veces.

#### Scenario: Sin señal
- **GIVEN** un socio sin conexión con entrenamientos de las últimas semanas en el teléfono
- **WHEN** abre Progreso
- **THEN** ve las estadísticas de esos entrenamientos y el aviso de que es lo guardado en el teléfono

#### Scenario: Entreno pendiente con conexión
- **GIVEN** un entrenamiento terminado hace un minuto que todavía no se sincronizó
- **WHEN** el socio abre Progreso con conexión
- **THEN** ese entrenamiento cuenta una sola vez

### Requirement: Estados de la pantalla de Progreso
La pantalla de Progreso SHALL mostrar un estado de carga mientras lee los datos, un estado vacío con la opción de empezar un entrenamiento cuando el socio no tiene entrenamientos, y un aviso con "Reintentar" si el servidor falla. Con la cadena suspendida, el progreso MUST poder verse aunque no se pueda empezar un entrenamiento.

#### Scenario: Sin entrenamientos
- **GIVEN** un socio que nunca entrenó
- **WHEN** abre Progreso
- **THEN** ve el estado vacío con "Empezar entrenamiento"

#### Scenario: Error del servidor
- **GIVEN** que el servidor responde con error
- **WHEN** el socio abre Progreso
- **THEN** ve un aviso con "Reintentar" y, mientras tanto, lo guardado en el teléfono

### Requirement: Tarjeta Cuerpo
La pantalla de Progreso SHALL mostrar una tarjeta «Cuerpo» con el último peso cargado, su fecha y la variación contra la medición de peso anterior, en la unidad del socio. Sin mediciones de peso, SHALL invitar a cargar la primera. Sin el consentimiento de medidas corporales, la tarjeta MUST NOT mostrar datos y SHALL llevar al pedido del consentimiento. Tocar la tarjeta SHALL abrir la pantalla Cuerpo con los segmentos Medidas y Fotos.

#### Scenario: Con mediciones
- **GIVEN** un socio con peso 80 kg el 1 de diciembre y 79,2 kg hoy
- **WHEN** abre Progreso
- **THEN** la tarjeta Cuerpo muestra 79,2 kg, la fecha de hoy y −0,8 kg

#### Scenario: Sin conexión
- **WHEN** un socio sin conexión abre Progreso
- **THEN** la tarjeta Cuerpo dice que necesita conexión y el resto de Progreso se ve con lo guardado en el teléfono
