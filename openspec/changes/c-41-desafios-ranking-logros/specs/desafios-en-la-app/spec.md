# desafios-en-la-app Specification

## Purpose

Define cómo el socio encuentra en la app los desafíos de su gimnasio, decide participar con un alias, sigue su progreso y el ranking, y deja de participar.

## ADDED Requirements

### Requirement: Lista de desafíos
La pantalla Desafíos SHALL mostrar los desafíos de la cadena activa en curso y próximos y, de los terminados, solo aquellos en los que el socio participó. Cada uno SHALL mostrar título, objetivo, fechas o días que faltan y, si participa, su progreso.

#### Scenario: Desafío en curso y próximo
- **GIVEN** un desafío en curso en el que el socio participa y otro que empieza en enero
- **WHEN** abre Desafíos
- **THEN** ve el primero con su progreso y los días que faltan, y el segundo con la fecha de inicio

#### Scenario: Sin desafíos
- **WHEN** el gimnasio no tiene desafíos en curso ni próximos y el socio no participó en ninguno
- **THEN** ve un mensaje que explica que acá aparecen los desafíos de su gimnasio

### Requirement: Participar es una decisión del socio
Nadie SHALL participar en un desafío sin sumarse. El socio SHALL poder sumarse a un desafío próximo o en curso. Antes de confirmar, la app MUST decirle qué van a ver los demás. Sumarse a un desafío terminado MUST rechazarse.

#### Scenario: Sumarse con ranking
- **WHEN** el socio toca "Participar" en un desafío con ranking
- **THEN** la app le pide un alias y le avisa que los demás participantes y el gimnasio ven ese alias y su progreso, no su nombre

#### Scenario: Sumarse sin ranking
- **WHEN** el socio toca "Participar" en un desafío sin ranking
- **THEN** queda sumado sin elegir alias y la app le dice que su progreso lo ve solo él

### Requirement: Alias
El alias SHALL tener de 3 a 20 caracteres: letras, números, espacios, punto, guion y guion bajo. MUST ser único dentro del desafío, sin distinguir mayúsculas ni acentos. La app SHALL proponer el último alias que usó y sugerir no usar el nombre completo. El socio SHALL poder cambiarlo hasta que el desafío se cierre.

#### Scenario: Alias ocupado
- **GIVEN** un participante con el alias "La Topo"
- **WHEN** otro socio elige "la topo" en el mismo desafío
- **THEN** la app le dice que ese alias ya está en uso y no lo suma

#### Scenario: Email como alias
- **WHEN** el socio escribe un email como alias
- **THEN** la app lo rechaza y explica qué caracteres se pueden usar

### Requirement: Detalle y ranking
El detalle SHALL mostrar las reglas del desafío, el progreso del socio contra el objetivo y cuántas personas participan. Si participa y hay ranking, SHALL mostrar los primeros 50 puestos con su fila destacada; si su puesto es mayor que 50, su fila MUST verse igual. Llegar al objetivo SHALL destacarse, y el progreso SHALL seguir sumando. Los kilos SHALL mostrarse en la unidad que eligió el socio.

#### Scenario: Puesto fuera de los primeros 50
- **GIVEN** un participante en el puesto 63
- **WHEN** abre el detalle
- **THEN** ve los 50 primeros y, aparte, su fila con el puesto 63

#### Scenario: Objetivo cumplido
- **GIVEN** un participante con 16 de 16 días
- **WHEN** abre el detalle
- **THEN** ve "Objetivo cumplido" y su posición sigue cambiando con nuevos días

#### Scenario: Resultado final
- **GIVEN** un desafío cerrado en el que participó
- **WHEN** abre el detalle
- **THEN** ve su resultado y su puesto final, y no puede cambiar el alias ni salir

### Requirement: Dejar de participar
El socio SHALL poder salir de un desafío próximo o en curso. Al salir, su alias y su progreso MUST borrarse del ranking en el momento. SHALL poder volver a sumarse mientras siga en curso.

#### Scenario: Salir
- **WHEN** el socio confirma que deja de participar
- **THEN** desaparece del ranking y el desafío vuelve a mostrarse como disponible

### Requirement: Desafío en Inicio
Inicio SHALL mostrar una tarjeta con el desafío en curso en el que el socio participa y que termina antes. Si no participa en ninguno y hay uno en curso, la tarjeta SHALL invitarlo a verlo. Sin desafíos en curso, la tarjeta MUST NO mostrarse.

#### Scenario: Participa en un desafío
- **GIVEN** un socio con 9 de 16 días en "Diciembre en movimiento"
- **WHEN** abre Inicio
- **THEN** ve la tarjeta con ese título, "9 de 16 días" y los días que faltan

### Requirement: Desafíos sin conexión
Sin conexión, la app SHALL mostrar los últimos desafíos descargados, con un aviso. Participar, cambiar el alias y salir MUST necesitar conexión. Con entrenamientos sin sincronizar, el detalle SHALL avisar que todavía no suman.

#### Scenario: Sin conexión
- **GIVEN** un socio que ya abrió Desafíos antes
- **WHEN** lo abre sin conexión
- **THEN** ve lo último descargado con el aviso y los botones para participar o salir están deshabilitados

#### Scenario: Entrenamiento pendiente
- **GIVEN** un participante con un entrenamiento sin sincronizar dentro de las fechas
- **WHEN** abre el detalle
- **THEN** ve que ese entrenamiento suma cuando se sincronice
