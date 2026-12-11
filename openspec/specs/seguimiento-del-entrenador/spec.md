# seguimiento-del-entrenador Specification

## Purpose

Permite al entrenador seguir desde el panel el progreso de los socios de sus sedes que le comparten sus entrenamientos, ver solo lo que cada socio marcó visible y dejarle comentarios.

## Requirements

### Requirement: Ficha del socio para el entrenador
El entrenador SHALL abrir desde Socios la ficha de un socio de sus sedes que tiene vigente el consentimiento de compartir con el entrenador. La ficha MUST mostrar nombre, sedes en común, la fecha del último entrenamiento visible, entrenamientos visibles por semana de las últimas 12 semanas y volumen semanal de esos entrenamientos. MUST NO mostrar email, teléfono, medidas, fotos ni nutrición.

#### Scenario: Socio que comparte
- **GIVEN** una socia de Centro que comparte sus entrenamientos y tiene 3 entrenamientos visibles esta semana
- **WHEN** la entrenadora de Centro abre su ficha
- **THEN** ve su nombre, la sede Centro, la fecha de su último entrenamiento visible y 3 entrenamientos en la semana actual

#### Scenario: Socio sin consentimiento
- **GIVEN** un socio de Centro que no comparte sus entrenamientos
- **WHEN** la entrenadora abre la dirección de su ficha
- **THEN** el panel muestra que el socio no comparte sus entrenamientos con ella y no muestra ningún dato suyo

#### Scenario: Socio de otra sede
- **WHEN** la entrenadora de Centro abre la ficha de un socio que solo tiene la sede Norte
- **THEN** el panel muestra lo mismo que para un socio sin consentimiento, sin revelar si el socio existe

### Requirement: Entrenamientos visibles en la ficha
La ficha SHALL listar, del más nuevo al más viejo y de a 20, los entrenamientos terminados, no borrados y marcados visibles para el entrenador, con título, fecha, duración, volumen y cantidad de series. Los entrenamientos no visibles MUST NO aparecer ni contarse en ningún número de la ficha.

#### Scenario: Entrenamiento no visible
- **GIVEN** una socia con 5 entrenamientos este mes, 2 de ellos no visibles
- **WHEN** la entrenadora abre su ficha
- **THEN** ve 3 entrenamientos y los totales del mes cuentan 3

#### Scenario: Más de 20 entrenamientos
- **GIVEN** un socio con 25 entrenamientos visibles
- **WHEN** la entrenadora pide la página siguiente
- **THEN** ve los 5 más viejos

### Requirement: Detalle de un entrenamiento para el entrenador
Al abrir un entrenamiento visible, el entrenador SHALL ver sus ejercicios en orden, con superseries, y cada serie con su tipo, peso, repeticiones, duración o distancia según el tipo de ejercicio, y RPE si lo tiene, junto con las notas del socio. MUST NO ver la foto del entrenamiento. Los pesos SHALL mostrarse en kg.

#### Scenario: Detalle con series
- **WHEN** la entrenadora abre un entrenamiento visible con sentadilla 3 × 8 a 100 kg
- **THEN** ve la sentadilla con sus 3 series de 8 repeticiones a 100 kg

#### Scenario: Entrenamiento con foto
- **GIVEN** un entrenamiento visible con foto
- **WHEN** la entrenadora lo abre
- **THEN** no ve la foto ni un enlace a ella

#### Scenario: Entrenamiento ocultado mientras lo mira
- **GIVEN** la entrenadora con el detalle de un entrenamiento abierto
- **WHEN** el socio lo marca no visible y la entrenadora recarga
- **THEN** el panel muestra que el entrenamiento ya no está disponible

### Requirement: Progreso por ejercicio para el entrenador
La ficha SHALL mostrar, para cada ejercicio presente en los entrenamientos visibles, la evolución del 1RM estimado y del mejor peso por sesión, y los mejores valores, calculados solo con series completadas, no borradas y que no son de calentamiento de entrenamientos visibles. MUST NO usar ni revelar récords logrados en entrenamientos no visibles.

#### Scenario: Récord en un entrenamiento no visible
- **GIVEN** un socio cuyo mejor peso en press de banca, 90 kg, está en un entrenamiento no visible, y su mejor peso visible es 80 kg
- **WHEN** la entrenadora abre el progreso del press de banca
- **THEN** ve 80 kg como mejor peso

#### Scenario: Calentamiento
- **GIVEN** una serie de calentamiento a 120 kg en un entrenamiento visible
- **WHEN** la entrenadora abre el progreso de ese ejercicio
- **THEN** esa serie no cuenta para el 1RM ni para el mejor peso

### Requirement: Comentar desde el panel
En el detalle de un entrenamiento visible, el entrenador SHALL poder escribir un comentario de 1 a 1000 caracteres, y editar o borrar los suyos. Los comentarios SHALL listarse del más viejo al más nuevo con autor, fecha y la marca "editado" si cambió. El entrenador SHALL ver los comentarios de otros entrenadores sobre ese entrenamiento, sin poder cambiarlos.

#### Scenario: Comentario nuevo
- **WHEN** la entrenadora escribe "Bajá el peso y cuidá la espalda" y lo envía
- **THEN** el comentario aparece al final de la lista con su nombre y la fecha

#### Scenario: Comentario vacío o largo
- **WHEN** la entrenadora envía un comentario vacío o de más de 1000 caracteres
- **THEN** el panel no lo envía y le explica el límite

#### Scenario: Comentario de otro entrenador
- **GIVEN** un comentario de otro entrenador de Centro en el entrenamiento
- **WHEN** la entrenadora lo mira
- **THEN** lo ve sin las acciones de editar ni borrar

#### Scenario: Consentimiento retirado al enviar
- **GIVEN** la entrenadora escribiendo un comentario
- **WHEN** el socio retira el consentimiento y ella envía
- **THEN** el comentario se rechaza con `SIN_PERMISO` y el panel le explica que el socio dejó de compartir sus entrenamientos

### Requirement: Solo el entrenador ve la ficha
La ficha y el detalle SHALL abrirse solo a quien es entrenador activo en una sede del socio. Un administrador de sede o un Jefe sin rol de entrenador MUST NO verlos. Un administrador de sede que también es entrenador SHALL verlos como entrenador.

#### Scenario: Administradora de sede
- **WHEN** la administradora de Centro, que no es entrenadora, abre la dirección de la ficha de un socio
- **THEN** el panel no muestra la ficha

#### Scenario: Administradora que también es entrenadora
- **GIVEN** una persona administradora de Centro y entrenadora de Centro
- **WHEN** abre la ficha de un socio de Centro que comparte sus entrenamientos
- **THEN** ve la ficha

### Requirement: Estados de la ficha
La ficha SHALL mostrar un estado vacío cuando el socio comparte pero no tiene entrenamientos visibles, un estado de carga y un estado de error con reintento. Con la cadena suspendida o de baja, la ficha MUST NO abrirse: el panel muestra "Cadena suspendida" como en el resto de las secciones, y la base rechaza comentar con `CADENA_SUSPENDIDA`.

#### Scenario: Sin entrenamientos visibles
- **GIVEN** un socio que comparte pero no marcó ningún entrenamiento visible
- **WHEN** la entrenadora abre su ficha
- **THEN** ve un mensaje que explica que el socio elige qué entrenamientos comparte

#### Scenario: Cadena suspendida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** la entrenadora abre la dirección de la ficha de un socio
- **THEN** ve "Cadena suspendida" sin navegación y sin la ficha
