## MODIFIED Requirements

### Requirement: Quién ve los entrenamientos
El socio SHALL ver sus entrenamientos, ejercicios, series, récords y los comentarios sobre ellos. Un entrenador SHALL ver un entrenamiento solo si es visible para el entrenador, no está borrado y el socio le comparte sus datos con el consentimiento vigente en una sede común. Nadie de otra cadena, ni los administradores ni el superadmin, MUST ver entrenamientos. Nadie MUST escribir en las tablas de entrenamiento salvo por la RPC de sincronización.

#### Scenario: Entrenamiento visible para la entrenadora
- **GIVEN** un socio que comparte sus datos con su entrenadora y un entrenamiento visible para ella
- **WHEN** la entrenadora consulta los entrenamientos del socio
- **THEN** ve ese entrenamiento con sus series

#### Scenario: Consentimiento retirado
- **GIVEN** un entrenamiento visible para la entrenadora y un socio que retiró el consentimiento de compartir con el entrenador
- **WHEN** la entrenadora consulta los entrenamientos del socio
- **THEN** no ve ninguno

#### Scenario: Administrador del gimnasio
- **WHEN** un administrador de sede de "Cadena Norte" consulta entrenamientos
- **THEN** no ve ninguno

#### Scenario: Escritura directa
- **WHEN** un socio intenta insertar una serie directo en la tabla
- **THEN** el sistema lo rechaza

#### Scenario: Entrenadora de otra sede
- **GIVEN** un socio que solo tiene la sede Norte, comparte con el entrenador y tiene un entrenamiento visible
- **WHEN** la entrenadora de Centro consulta entrenamientos
- **THEN** no ve ninguno del socio

### Requirement: Comentarios del entrenador
Un entrenador SHALL poder comentar un entrenamiento que puede ver, con un texto de 1 a 1000 caracteres, y editar o borrar solo sus propios comentarios mientras sigue pudiendo ver el entrenamiento. El socio SHALL leer los comentarios de sus entrenamientos.

#### Scenario: Comentario en un entrenamiento visible
- **WHEN** la entrenadora comenta "Buena técnica en la sentadilla" en un entrenamiento visible para ella
- **THEN** el socio ve el comentario

#### Scenario: Comentario en un entrenamiento no visible
- **WHEN** la entrenadora intenta comentar un entrenamiento no visible para ella
- **THEN** el sistema lo rechaza

#### Scenario: Editar el comentario de otro entrenador
- **WHEN** la entrenadora intenta editar el comentario de otro entrenador
- **THEN** el sistema lo rechaza y el comentario no cambia

## ADDED Requirements

### Requirement: Cortes inmediatos del acceso del entrenador
El acceso del entrenador a un entrenamiento, sus ejercicios, sus series y sus comentarios MUST cortarse en la siguiente consulta cuando el socio retira el consentimiento, marca el entrenamiento no visible o lo borra, cuando dejan de compartir sede, o cuando la membresía del entrenador o la del socio deja de estar activa. Volver a cumplir todas las condiciones SHALL devolver el acceso sin perder nada.

#### Scenario: Entrenamiento ocultado
- **GIVEN** un entrenamiento visible que la entrenadora ya vio
- **WHEN** el socio lo marca no visible y la entrenadora vuelve a consultar
- **THEN** no ve el entrenamiento, ni sus series, ni sus comentarios

#### Scenario: Socio que cambia de sede
- **GIVEN** un socio de Centro que comparte con la entrenadora de Centro
- **WHEN** el socio deja la sede Centro y queda solo en Norte
- **THEN** la entrenadora de Centro deja de ver sus entrenamientos

#### Scenario: Entrenador dado de baja
- **WHEN** la membresía de la entrenadora pasa a baja y ella consulta entrenamientos
- **THEN** no ve ninguno

#### Scenario: Consentimiento otorgado de nuevo
- **GIVEN** un socio que retiró el consentimiento y lo vuelve a dar
- **WHEN** la entrenadora consulta sus entrenamientos
- **THEN** vuelve a ver los que siguen marcados visibles

### Requirement: Lo que el entrenador nunca ve
Un entrenador MUST NO leer récords personales de otros, la foto de un entrenamiento ajeno, medidas corporales, fotos de progreso ni ningún dato de nutrición, aunque el socio le comparta sus entrenamientos (PA-03). Las tablas futuras de medidas y fotos de progreso MUST nacer sin acceso para el entrenador.

#### Scenario: Récords de un socio que comparte
- **GIVEN** un socio que comparte con la entrenadora
- **WHEN** la entrenadora consulta los récords personales
- **THEN** no ve ninguno del socio

#### Scenario: Nutrición de un socio que comparte
- **GIVEN** un socio que comparte con la entrenadora y registra comidas
- **WHEN** la entrenadora consulta cualquier tabla o función de nutrición
- **THEN** no obtiene ningún dato del socio

### Requirement: El entrenador que también es socio
Un entrenador que también es socio de la cadena SHALL ver sus propios entrenamientos solo como socio. MUST NO comentar sus propios entrenamientos ni aparecer en su propia lista de socios.

#### Scenario: Comentar lo propio
- **GIVEN** una entrenadora de Centro que también es socia de Centro y comparte sus entrenamientos
- **WHEN** intenta comentar uno de sus entrenamientos
- **THEN** el sistema lo rechaza con `SIN_PERMISO`

### Requirement: Estado de lectura de los comentarios
El sistema SHALL guardar, por socio, qué comentarios de sus entrenamientos ya leyó, y SHALL permitirle solo a él marcarlos leídos. Un comentario editado después de leído MUST volver a no leído. El estado de lectura MUST NO ser visible para el entrenador.

#### Scenario: Marcar leído un comentario ajeno
- **WHEN** un entrenador intenta marcar leído un comentario de un entrenamiento de un socio
- **THEN** el sistema lo rechaza y nada cambia

#### Scenario: Cantidad de no leídos
- **GIVEN** un socio con 3 comentarios, 1 leído
- **WHEN** pide la cantidad de no leídos de la cadena
- **THEN** recibe 2

### Requirement: Comentarios después del corte
Los comentarios SHALL seguir siendo del socio cuando el entrenador pierde el acceso o se da de baja: el socio SHALL seguir leyéndolos con el nombre del autor, y SHALL incluirse en la exportación de sus datos. Borrar un entrenamiento MUST ocultar sus comentarios también al socio.

#### Scenario: Entrenadora dada de baja
- **GIVEN** un comentario de una entrenadora cuya membresía pasó a baja
- **WHEN** el socio abre sus comentarios
- **THEN** lo sigue viendo con el nombre de la entrenadora
