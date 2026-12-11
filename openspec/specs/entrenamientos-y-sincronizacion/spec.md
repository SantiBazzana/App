# entrenamientos-y-sincronizacion Specification

## Purpose

Define cómo se guardan en la base los entrenamientos del socio: sus ejercicios y series según el tipo de ejercicio, la sincronización idempotente desde el teléfono con versiones y fusión de series, el volumen y los récords que recalcula el servidor, quién ve cada entrenamiento y los comentarios del entrenador, las fotos, los ejercicios recientes y qué pasa con la cadena suspendida.

## Requirements

### Requirement: Entrenamientos del socio por cadena
Todo entrenamiento SHALL pertenecer a un socio dentro de una cadena y MUST tener un identificador generado en el teléfono, un inicio y una versión positiva. El fin MAY faltar mientras la sesión está en curso, y si está MUST NOT ser anterior al inicio. El título MUST tener entre 1 y 120 caracteres y las notas hasta 2000. La visibilidad para el entrenador SHALL empezar apagada.

#### Scenario: Entrenamiento terminado
- **WHEN** un socio de "Cadena Norte" sincroniza un entrenamiento con inicio a las 18:00 y fin a las 19:05
- **THEN** el sistema lo guarda con una duración de 3900 segundos

#### Scenario: Fin anterior al inicio
- **WHEN** un socio sincroniza un entrenamiento con fin anterior al inicio
- **THEN** el sistema lo rechaza con `DATOS_INVALIDOS`

#### Scenario: Visibilidad por defecto
- **WHEN** un socio sincroniza un entrenamiento sin indicar la visibilidad
- **THEN** el entrenamiento queda no visible para el entrenador

### Requirement: Series válidas según el tipo de ejercicio
Cada serie SHALL tener un tipo (calentamiento, normal, al fallo o drop set) y solo los campos que admite el tipo de su ejercicio: peso, repeticiones, duración o distancia. El sistema MUST rechazar un campo que el tipo no admite con `CAMPO_NO_PERMITIDO`, valores fuera de rango con `DATOS_INVALIDOS`, y una serie con RPE y RIR a la vez. Una serie completada MUST tener la hora en que se completó. Los pesos SHALL guardarse en kilos.

#### Scenario: Duración en un ejercicio de peso y repeticiones
- **WHEN** un socio sincroniza una serie de "Press de banca" con duración de 30 segundos
- **THEN** el sistema la rechaza con `CAMPO_NO_PERMITIDO`

#### Scenario: RPE y RIR juntos
- **WHEN** un socio sincroniza una serie con RPE 8 y RIR 2
- **THEN** el sistema la rechaza con `DATOS_INVALIDOS`

#### Scenario: Serie de plancha
- **WHEN** un socio sincroniza una serie de "Plancha" con 45 segundos
- **THEN** el sistema la guarda

### Requirement: Ejercicios permitidos en un entrenamiento
Un entrenamiento SHALL usar solo ejercicios que el socio puede usar en esa cadena: globales, del gimnasio de la cadena o personales propios, sin borrar. El sistema MUST rechazar cualquier otro con `EJERCICIO_NO_PERMITIDO`, y MUST aceptar hasta 50 ejercicios por entrenamiento y 50 series por ejercicio.

#### Scenario: Ejercicio personal de otro socio
- **WHEN** un socio sincroniza un entrenamiento con un ejercicio personal de otro socio
- **THEN** el sistema lo rechaza con `EJERCICIO_NO_PERMITIDO`

#### Scenario: Demasiadas series
- **WHEN** un socio sincroniza un ejercicio con 51 series
- **THEN** el sistema lo rechaza con `DATOS_INVALIDOS`

### Requirement: Sincronización idempotente
El sistema SHALL guardar un entrenamiento con la RPC `sync_entrenamiento`, que recibe el entrenamiento completo y devuelve el estado final con volumen, cantidad de series, duración, si aplicó cambios y los récords nuevos. Reenviar la misma versión MUST NOT cambiar nada ni duplicar series.

#### Scenario: Reintento tras perder la respuesta
- **GIVEN** un entrenamiento sincronizado en la versión 2
- **WHEN** el teléfono reenvía la versión 2 porque no recibió la respuesta
- **THEN** el sistema devuelve el mismo estado, indica que no aplicó cambios y no duplica ninguna serie

### Requirement: Conflictos por versión sin perder series
Ante una versión mayor que la guardada, el sistema SHALL reemplazar los datos del entrenamiento y su lista de ejercicios, y fusionar las series por identificador. Ante una versión menor, el sistema MUST conservar los datos guardados pero sumar las series que no existían. Una serie marcada como borrada MUST NOT volver con una versión menor.

#### Scenario: Versión mayor
- **GIVEN** un entrenamiento guardado en la versión 2 con el título "Torso"
- **WHEN** llega la versión 3 con el título "Torso pesado"
- **THEN** el entrenamiento queda con el título "Torso pesado" y la versión 3

#### Scenario: Versión vieja con una serie nueva
- **GIVEN** un entrenamiento guardado en la versión 3
- **WHEN** llega la versión 2 con una serie que el servidor no tenía
- **THEN** el sistema conserva los datos de la versión 3 y suma esa serie

#### Scenario: Serie borrada no revive
- **GIVEN** una serie borrada en la versión 3
- **WHEN** llega la versión 2 con esa serie sin borrar
- **THEN** la serie sigue borrada

#### Scenario: Mismo identificador de otro socio
- **WHEN** un socio sincroniza un entrenamiento cuyo identificador pertenece a otro socio
- **THEN** el sistema lo rechaza con `ENTRENAMIENTO_AJENO`

### Requirement: Borrar un entrenamiento
El socio SHALL poder borrar un entrenamiento sincronizando una versión mayor marcada como borrada. El entrenamiento borrado MUST dejar de verse y de contar para volumen y récords, y MUST NOT volver con una versión menor o igual.

#### Scenario: Borrar y recalcular récords
- **GIVEN** un entrenamiento con el récord de mayor peso en "Press de banca" con 80 kg y otro anterior con 75 kg
- **WHEN** el socio borra el entrenamiento de 80 kg
- **THEN** el récord de mayor peso en "Press de banca" pasa a 75 kg

### Requirement: Volumen calculado por el servidor
El servidor SHALL calcular el volumen como la suma de kilos efectivos por repeticiones de las series completadas que no son de calentamiento, con los kilos efectivos de RN-EN-07 y el peso corporal informado en el entrenamiento. Sin peso corporal, las series de ejercicios de peso corporal MUST NOT sumar volumen. Los ejercicios de duración o distancia MUST NOT sumar volumen. El cálculo MUST dar el mismo resultado que `packages/shared` para los casos de paridad.

#### Scenario: Calentamiento excluido
- **GIVEN** una serie de calentamiento de 40 kg × 10 y una serie normal de 60 kg × 8 en "Press de banca"
- **WHEN** el socio sincroniza el entrenamiento
- **THEN** el volumen es 480 kg

#### Scenario: Dominadas con lastre
- **GIVEN** un socio de 78 kg con una serie de "Fondos con lastre" de 10 kg × 10
- **WHEN** sincroniza el entrenamiento
- **THEN** el volumen es 880 kg

### Requirement: Récords personales
El servidor SHALL guardar, por socio, cadena, ejercicio y tipo de récord, el mejor valor histórico con la serie y la fecha en que se logró. Solo cuentan series completadas que no son de calentamiento, de entrenamientos no borrados. El 1RM estimado MUST usar Epley y MUST NOT calcularse con más de 12 repeticiones. Ante un empate, el récord SHALL seguir siendo el más antiguo. Después de cada cambio, los récords de los ejercicios tocados MUST recalcularse sobre todo el historial.

#### Scenario: Nuevo récord de peso
- **GIVEN** un socio con récord de mayor peso de 75 kg en "Press de banca"
- **WHEN** sincroniza una serie de 80 kg × 5
- **THEN** el récord pasa a 80 kg y la respuesta lo informa como récord nuevo

#### Scenario: Más de 12 repeticiones
- **WHEN** un socio sincroniza una única serie de 50 kg × 15 en "Press de banca"
- **THEN** no se registra récord de 1RM estimado para esa serie

#### Scenario: Plancha más larga
- **GIVEN** un socio con récord de 60 segundos en "Plancha"
- **WHEN** sincroniza una serie de 75 segundos
- **THEN** el récord de mayor duración pasa a 75 segundos

### Requirement: Una sesión en curso por dispositivo
El sistema SHALL admitir una sola sesión en curso (sin fin) por socio y dispositivo. Una segunda sesión en curso en el mismo dispositivo MUST rechazarse con `SESION_EN_CURSO`.

#### Scenario: Segunda sesión en el mismo teléfono
- **GIVEN** un socio con una sesión en curso en su teléfono
- **WHEN** sincroniza otra sesión en curso desde el mismo teléfono
- **THEN** el sistema la rechaza con `SESION_EN_CURSO`

#### Scenario: Sesión en otro dispositivo
- **GIVEN** un socio con una sesión en curso en su teléfono
- **WHEN** sincroniza una sesión en curso desde su tablet
- **THEN** el sistema la acepta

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

### Requirement: Cadena suspendida
Con la cadena suspendida, el socio SHALL seguir viendo sus entrenamientos y SHALL poder sincronizar los que empezaron antes de la suspensión. Un entrenamiento que empezó después de la suspensión MUST rechazarse con `CADENA_SUSPENDIDA`, y comentar MUST rechazarse con `CADENA_SUSPENDIDA`. Con la cadena dada de baja, toda sincronización MUST rechazarse. El sistema SHALL registrar el momento en que la cadena se suspendió y borrarlo cuando se reactiva.

#### Scenario: Entrenamiento anterior a la suspensión
- **GIVEN** "Cadena Norte" suspendida el martes
- **WHEN** un socio sincroniza un entrenamiento que empezó el lunes
- **THEN** el sistema lo guarda

#### Scenario: Entrenamiento posterior a la suspensión
- **GIVEN** "Cadena Norte" suspendida el martes
- **WHEN** un socio sincroniza un entrenamiento que empezó el miércoles
- **THEN** el sistema lo rechaza con `CADENA_SUSPENDIDA`

#### Scenario: Cadena reactivada
- **GIVEN** "Cadena Norte" suspendida y después reactivada
- **WHEN** un socio sincroniza el entrenamiento que había quedado pendiente
- **THEN** el sistema lo guarda

### Requirement: Fotos del entrenamiento
El sistema SHALL guardar las fotos de entrenamiento en un espacio privado, en la carpeta del socio. Solo el socio MUST poder subir, ver y borrar sus fotos.

#### Scenario: Foto de otro socio
- **WHEN** un socio intenta ver la foto del entrenamiento de otro socio
- **THEN** el sistema se lo niega

### Requirement: Ejercicios recientes
El sistema SHALL devolver los ejercicios que el socio usó en sus entrenamientos no borrados de la cadena, del más reciente al más viejo, sin repetir, hasta el límite pedido y solo si todavía puede verlos.

#### Scenario: Recientes en orden
- **GIVEN** un socio que hizo "Sentadilla con barra" el lunes y "Press de banca" el miércoles
- **WHEN** pide sus ejercicios recientes
- **THEN** recibe primero "Press de banca" y después "Sentadilla con barra"

### Requirement: Últimas series por ejercicio
El sistema SHALL devolver al socio, para cada ejercicio que entrenó en una cadena, las series de la última sesión terminada y no borrada que lo incluyó, ordenadas y renumeradas desde 1. MUST incluir solo las series completadas, sin las de calentamiento ni las borradas, y solo los entrenamientos propios de la cadena pedida. Un entrenamiento en curso MUST NOT contar. Un usuario anónimo MUST NOT poder consultarlas.

#### Scenario: La sesión más reciente
- **GIVEN** un socio de "Cadena Norte" con "Press de banca" a 75 kg × 5 hace 3 días y a 80 kg × 5 ayer
- **WHEN** consulta sus últimas series por ejercicio en "Cadena Norte"
- **THEN** "Press de banca" trae la sesión de ayer, con 80 kg × 5

#### Scenario: Sin calentamientos ni entrenamientos borrados
- **GIVEN** un socio cuya última sesión de "Sentadilla" está borrada, y la anterior tiene un calentamiento y dos series normales
- **WHEN** consulta sus últimas series
- **THEN** "Sentadilla" trae la sesión anterior, solo con las dos series normales

#### Scenario: Solo lo propio y de la cadena pedida
- **GIVEN** un socio con entrenamientos en "Cadena Norte" y otro socio con entrenamientos en la misma cadena
- **WHEN** el primero consulta sus últimas series en "Cadena Norte"
- **THEN** recibe solo las suyas

#### Scenario: Anónimo
- **WHEN** un usuario sin sesión consulta las últimas series
- **THEN** el sistema lo rechaza

### Requirement: Lista de entrenamientos propios para el progreso
El servidor SHALL devolver al socio sus entrenamientos terminados y no borrados en una cadena, con inicio, fin, duración, volumen, repeticiones, series que cuentan y series que cuentan por ejercicio. MUST devolver solo datos del socio autenticado en la cadena pedida y MUST rechazar el pedido sin sesión iniciada.

#### Scenario: Solo lo propio
- **GIVEN** dos socios de la misma cadena con entrenamientos
- **WHEN** el primero pide su lista
- **THEN** recibe solo sus entrenamientos

#### Scenario: Otra cadena
- **GIVEN** un socio con entrenamientos en dos cadenas
- **WHEN** pide su lista de la cadena A
- **THEN** no recibe los entrenamientos de la cadena B

#### Scenario: Borrados y en curso
- **GIVEN** un entrenamiento borrado y otro en curso
- **WHEN** el socio pide su lista
- **THEN** ninguno de los dos aparece

#### Scenario: Sin sesión
- **WHEN** alguien sin sesión iniciada pide la lista
- **THEN** el servidor lo rechaza

### Requirement: Series propias de un ejercicio
El servidor SHALL devolver al socio, para un ejercicio, las series que cuentan de cada sesión terminada y no borrada que lo incluyó, con el tipo de ejercicio y el peso corporal registrado en esa sesión. MUST NOT incluir series borradas, no completadas ni de calentamiento, y MUST devolver solo datos del socio autenticado en la cadena pedida.

#### Scenario: Series de un ejercicio
- **GIVEN** una sesión de press de banca con una serie de calentamiento, dos completadas y una sin marcar
- **WHEN** el socio pide las series de press de banca
- **THEN** recibe esa sesión con las dos series completadas

#### Scenario: Series de otro socio
- **GIVEN** otro socio de la misma cadena que entrenó press de banca
- **WHEN** el primero pide las series de press de banca
- **THEN** no recibe las sesiones del otro socio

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
