# desafios-del-gimnasio Specification

## Purpose

Define los desafíos que una cadena propone a sus socios: qué tipos hay, cómo se calcula el progreso, cuándo se cierran, qué muestra el ranking y quién los gestiona desde el panel.

## ADDED Requirements

### Requirement: Tipos de desafío
Un desafío SHALL pertenecer a una cadena y tener título, descripción opcional, tipo, objetivo, fecha de inicio, fecha de fin y la opción de ranking. Los tipos son: días entrenados (objetivo en días), kilos movidos en un ejercicio (objetivo en kg) y semanas seguidas (objetivo en semanas). El de kilos MUST indicar un ejercicio de peso y repeticiones, general o de la misma cadena, no personal.

#### Scenario: Desafío de kilos
- **WHEN** el Jefe de "Cadena Norte" crea un desafío de 20.000 kg en "Press de banca"
- **THEN** el desafío queda creado con ese ejercicio

#### Scenario: Kilos sin ejercicio
- **WHEN** un admin crea un desafío de kilos sin elegir un ejercicio
- **THEN** el sistema lo rechaza

#### Scenario: Ejercicio de otra cadena
- **WHEN** un admin de "Cadena Norte" crea un desafío con un ejercicio propio de "Cadena Sur"
- **THEN** el sistema lo rechaza

### Requirement: Duración y objetivo alcanzable
Un desafío SHALL durar entre 7 y 31 días, contando el primero y el último. Al crearlo, la fecha de inicio MUST NO ser anterior a hoy. El objetivo MUST ser mayor que cero y, en días entrenados y semanas seguidas, MUST NO superar los días o las semanas (de lunes a domingo) que abarcan las fechas. Las fechas SHALL interpretarse en la zona horaria de la cadena.

#### Scenario: Objetivo imposible
- **WHEN** un admin crea un desafío de 35 días entrenados del 1 al 31 de enero
- **THEN** el sistema lo rechaza y explica que el máximo es 31

#### Scenario: Más de un mes
- **WHEN** un admin crea un desafío de 45 días
- **THEN** el sistema lo rechaza

### Requirement: Entrenamientos que suman
Para un desafío SHALL contar solo un entrenamiento propio de esa cadena, terminado, no borrado, con al menos una serie completada que no sea de calentamiento y cuyo inicio, en la hora de la cadena, cae entre el primer y el último día. SHALL contar aunque sea anterior al momento en que el socio se sumó.

#### Scenario: Se suma a mitad de mes
- **GIVEN** un socio que entrenó 4 días distintos desde el 1 de diciembre
- **WHEN** se suma el 10 de diciembre al desafío de diciembre de días entrenados
- **THEN** su progreso arranca en 4

#### Scenario: Entrenamiento vacío
- **WHEN** un participante termina un entrenamiento sin ninguna serie completada
- **THEN** su progreso no cambia

#### Scenario: Entrenamiento en otra cadena
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur" que participa en un desafío de "Cadena Norte"
- **WHEN** registra un entrenamiento en "Cadena Sur"
- **THEN** su progreso en el desafío de "Cadena Norte" no cambia

### Requirement: Cálculo del progreso
El servidor SHALL calcular el progreso de cada participante después de cada sincronización y MUST NO aceptar un progreso enviado por la app. En días entrenados cuenta como máximo uno por día. En kilos suma el volumen de las series del ejercicio, según `metricas-de-entrenamiento`. En semanas seguidas es la racha más larga de semanas con al menos un entrenamiento dentro de las fechas. Corregir o borrar un entrenamiento MUST recalcularlo.

#### Scenario: Dos entrenamientos el mismo día
- **GIVEN** un participante con 5 días en un desafío de días entrenados
- **WHEN** sincroniza dos entrenamientos del mismo día nuevo
- **THEN** su progreso es 6

#### Scenario: Kilos del ejercicio
- **GIVEN** un participante con 10.000 kg en un desafío de "Press de banca"
- **WHEN** sincroniza 3 series normales de 80 kg × 10 en "Press de banca" y 3 series de "Sentadilla con barra"
- **THEN** su progreso es 12.400 kg

#### Scenario: Semanas seguidas con un corte
- **GIVEN** un participante que entrenó en la primera, la segunda y la cuarta semana del desafío
- **WHEN** el servidor calcula su progreso
- **THEN** su progreso es 2

#### Scenario: Entrenamiento borrado
- **GIVEN** un participante con 6 días en un desafío en curso
- **WHEN** borra el único entrenamiento de uno de esos días
- **THEN** su progreso es 5

### Requirement: Cierre del desafío
El progreso SHALL seguir aceptando entrenamientos de las fechas del desafío hasta 3 días después del último día, para los que se sincronizan tarde. Durante esos días el desafío SHALL figurar como "Cerrando". Después el resultado MUST quedar fijo, aunque un entrenamiento se corrija o se borre.

#### Scenario: Entrenamiento sin conexión que llega tarde
- **GIVEN** un desafío que terminó el 31 de diciembre
- **WHEN** el 2 de enero se sincroniza un entrenamiento del 31 de diciembre de un participante
- **THEN** suma a su progreso

#### Scenario: Después del cierre
- **GIVEN** un desafío que terminó el 31 de diciembre
- **WHEN** el 5 de enero un participante borra un entrenamiento de diciembre
- **THEN** el resultado del desafío no cambia

### Requirement: Una falla en desafíos no pierde un entrenamiento
Si falla la actualización de desafíos o de logros, el entrenamiento MUST guardarse igual. La siguiente sincronización del socio SHALL corregir el progreso.

#### Scenario: Falla al actualizar el progreso
- **WHEN** un socio sincroniza un entrenamiento y la actualización del desafío falla
- **THEN** el entrenamiento queda guardado con su volumen y sus récords

### Requirement: Ranking solo con alias
En un desafío con ranking, el ranking SHALL mostrar solo posición, alias y progreso, de mayor a menor. Los empates MUST compartir la posición. MUST NO incluir nombre, email, foto, sede ni ningún identificador de la persona. Un participante dado de baja como socio MUST NO figurar. En un desafío sin ranking nadie SHALL ver el progreso de otra persona.

#### Scenario: Sin datos personales
- **GIVEN** la socia Martina González, que participa con el alias "La Topo"
- **WHEN** otro participante o un admin pide el ranking
- **THEN** recibe "La Topo" con su posición y progreso, y nada que la identifique como Martina

#### Scenario: Empate
- **GIVEN** tres participantes con 12, 12 y 10 días
- **WHEN** se muestra el ranking
- **THEN** las posiciones son 1, 1 y 3

#### Scenario: Desafío sin ranking
- **WHEN** un participante o un admin pide el ranking de un desafío sin ranking
- **THEN** no recibe ninguna fila

### Requirement: Quién ve cada cosa
Los desafíos de una cadena SHALL verlos solo sus socios activos, su staff y el superadmin. Cada socio MUST ver solo su propia participación. El ranking SHALL verlo quien participa, el Jefe y los admins de sede de la cadena. Nadie de otra cadena MUST ver sus desafíos, participantes ni cantidades.

#### Scenario: Desafío de otra cadena
- **WHEN** un socio de "Cadena Sur" pide los desafíos, el ranking o la participación de un desafío de "Cadena Norte"
- **THEN** no recibe nada y no puede participar

#### Scenario: Socio que no participa
- **WHEN** un socio de la cadena que no participa pide el ranking
- **THEN** no recibe ninguna fila

#### Scenario: Participación ajena
- **WHEN** un admin o un entrenador consulta las participaciones de la cadena
- **THEN** no puede saber qué persona está detrás de cada alias

### Requirement: Gestión desde el panel
La sección Desafíos del panel SHALL listar los desafíos de la cadena en tres grupos (En curso, Próximos y Terminados) con tipo, fechas, participantes y cuántos llegaron al objetivo. El Jefe y los admins de sede de una cadena activa SHALL poder crear, editar y borrar cualquier desafío de su cadena. El entrenador MUST NO poder hacerlo. Con la cadena suspendida, todo cambio MUST rechazarse con `CADENA_SUSPENDIDA`.

#### Scenario: Crear un desafío
- **WHEN** la administradora de Centro crea "Enero en movimiento", 16 días entrenados, del 1 al 31 de enero, con ranking
- **THEN** aparece en Próximos y los socios de la cadena lo ven en la app

#### Scenario: Entrenadora
- **WHEN** la entrenadora de Centro intenta crear un desafío
- **THEN** el sistema lo rechaza y no crea nada

#### Scenario: Sin desafíos
- **WHEN** el Jefe abre Desafíos en una cadena que nunca creó uno
- **THEN** ve una explicación corta y el botón para crear el primero

### Requirement: Cambios después de publicado
Cuando un desafío ya empezó o tiene al menos un participante, SHALL poder cambiarse solo el título y la descripción. Tipo, ejercicio, objetivo, fechas y ranking MUST quedar fijos.

#### Scenario: Cambiar el objetivo con participantes
- **GIVEN** un desafío con 3 participantes
- **WHEN** un admin intenta bajar el objetivo
- **THEN** el sistema lo rechaza y el formulario muestra ese campo bloqueado con el motivo

#### Scenario: Corregir el título
- **GIVEN** un desafío en curso
- **WHEN** un admin corrige el título
- **THEN** los socios ven el título nuevo y los progresos no cambian

### Requirement: Borrar un desafío
Borrar un desafío SHALL pedir confirmación indicando cuántas personas participan. Un desafío borrado MUST dejar de verse en el panel y en la app. Los logros ya ganados MUST conservarse.

#### Scenario: Borrar con participantes
- **GIVEN** un desafío con 38 participantes
- **WHEN** un admin elige borrarlo
- **THEN** la confirmación dice que 38 personas dejan de verlo y que no se puede deshacer

### Requirement: Ocultar un alias
El Jefe y los admins de sede SHALL poder ocultar un alias del ranking. La persona SHALL seguir participando, y en el ranking SHALL figurar como "Alias oculto" hasta que elija otro. Ocultar MUST NO revelar al admin quién es.

#### Scenario: Alias ofensivo
- **WHEN** un admin oculta el alias de la fila 4
- **THEN** la fila 4 muestra "Alias oculto" con el mismo progreso
- **AND** esa persona ve en la app que el gimnasio ocultó su alias y puede elegir otro
