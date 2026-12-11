# rutinas-y-plantillas Specification

## Purpose

Define las rutinas de entrenamiento: carpetas del socio, rutinas de la plataforma, del gimnasio, del entrenador y del socio, sus ejercicios con objetivos y superseries, quién ve y edita cada una, la asignación del entrenador y la copia a "Mis rutinas", respetando el aislamiento entre cadenas.

## Requirements

### Requirement: Cuatro tipos de dueño de una rutina
Toda rutina SHALL tener exactamente un dueño: la plataforma (sin cadena ni persona), un gimnasio (una cadena, sin persona), un entrenador o un socio (una persona dentro de una cadena). Las rutinas de la plataforma y del gimnasio MUST ser plantillas, y las del socio MUST NOT serlo. El sistema MUST rechazar una rutina cuyos datos no coincidan con su dueño.

#### Scenario: Rutina del socio sin persona
- **WHEN** se intenta guardar una rutina de socio sin persona dueña
- **THEN** el sistema la rechaza

#### Scenario: Rutina de la plataforma con cadena
- **WHEN** se intenta guardar una rutina de la plataforma asociada a "Cadena Norte"
- **THEN** el sistema la rechaza

### Requirement: Datos válidos de la rutina
El sistema MUST rechazar una rutina sin nombre o con un nombre de más de 80 caracteres o con espacios en los extremos, y notas de más de 2000 caracteres. El dueño, la cadena, la persona, si es plantilla y de qué rutina se copió MUST NOT cambiar después de crearla. El nombre de una rutina no necesita ser único.

#### Scenario: Nombre vacío
- **WHEN** un socio crea una rutina con nombre vacío
- **THEN** el sistema la rechaza

#### Scenario: Cambiar el dueño
- **WHEN** un socio intenta convertir su rutina en una rutina del gimnasio
- **THEN** el sistema lo rechaza

#### Scenario: Dos rutinas con el mismo nombre
- **GIVEN** un socio con la rutina "Torso"
- **WHEN** crea otra rutina "Torso"
- **THEN** el sistema la acepta

### Requirement: Ejercicios de la rutina con objetivos
Cada rutina SHALL tener ejercicios en orden, hasta 50. Cada uno puede tener series, peso en kg, repeticiones fijas o en rango, duración, distancia, descanso y notas, todos opcionales y dentro de sus límites. El sistema MUST rechazar repeticiones fijas y rango a la vez, y un rango con mínimo mayor que el máximo.

#### Scenario: Rango de repeticiones
- **WHEN** un socio guarda "Press de banca" con 4 series de 8 a 12 repeticiones y 90 segundos de descanso
- **THEN** el sistema lo acepta

#### Scenario: Rango invertido
- **WHEN** un socio guarda un ejercicio con 12 a 8 repeticiones
- **THEN** el sistema lo rechaza

#### Scenario: Más de 50 ejercicios
- **GIVEN** una rutina con 50 ejercicios
- **WHEN** el socio agrega otro
- **THEN** el sistema lo rechaza

### Requirement: Superseries y circuitos
Los ejercicios de una rutina con el mismo número de grupo SHALL formar una superserie o circuito. Un ejercicio sin grupo se hace solo.

#### Scenario: Superserie de dos ejercicios
- **WHEN** un socio pone "Curl de bíceps con mancuernas" y "Fondos con lastre" en el grupo 1
- **THEN** la rutina guarda los dos como una superserie

### Requirement: Qué ejercicios puede usar cada rutina
Una rutina de la plataforma SHALL usar solo ejercicios globales. Una rutina del gimnasio o del entrenador SHALL usar ejercicios globales o del gimnasio de su cadena. Una rutina del socio SHALL usar además sus ejercicios personales de esa cadena. El sistema MUST rechazar cualquier otro ejercicio, y uno borrado.

#### Scenario: Ejercicio personal en una rutina asignada
- **WHEN** un entrenador agrega un ejercicio personal a una rutina para asignar
- **THEN** el sistema lo rechaza

#### Scenario: Ejercicio de otra cadena
- **WHEN** un socio de "Cadena Sur" agrega a su rutina un ejercicio del gimnasio de "Cadena Norte"
- **THEN** el sistema lo rechaza

#### Scenario: Ejercicio borrado después
- **GIVEN** una rutina con un ejercicio personal
- **WHEN** el socio borra ese ejercicio
- **THEN** la rutina lo sigue teniendo

### Requirement: Rutinas propias del socio
Un socio activo de una cadena SHALL poder crear, editar y borrar sus rutinas en esa cadena. Sus rutinas MUST ser visibles solo para él y solo en esa cadena: ni otros socios, ni el staff, ni el superadministrador MUST poder leerlas. Borrar una rutina SHALL marcarla como borrada sin eliminarla.

#### Scenario: Otro socio no la ve
- **WHEN** un socio de "Cadena Norte" consulta las rutinas
- **THEN** no ve las rutinas de otro socio de esa cadena

#### Scenario: La misma persona en otra cadena
- **GIVEN** una socia de "Cadena Norte" y de "Cadena Sur" con una rutina en "Cadena Norte"
- **WHEN** consulta las rutinas de "Cadena Sur"
- **THEN** no ve esa rutina

#### Scenario: El entrenador no la ve
- **WHEN** un entrenador consulta las rutinas de un socio que le comparte sus datos
- **THEN** no ve las rutinas propias del socio

### Requirement: Carpetas de rutinas
Un socio activo SHALL poder crear, renombrar, ordenar y borrar carpetas en su cadena, visibles solo para él, y guardar en ellas sus rutinas. El sistema MUST rechazar una carpeta de otra persona u otra cadena, y una carpeta en una rutina que no es del socio. Borrar una carpeta MUST dejar sus rutinas sin carpeta, sin borrarlas.

#### Scenario: Borrar una carpeta
- **GIVEN** la carpeta "Lunes y jueves" con la rutina "Mi rutina de piernas"
- **WHEN** el socio borra la carpeta
- **THEN** "Mi rutina de piernas" sigue existiendo, sin carpeta

#### Scenario: Carpeta ajena
- **WHEN** un socio guarda su rutina en la carpeta de otro socio
- **THEN** el sistema lo rechaza

### Requirement: Plantillas generales y del gimnasio
Todos los usuarios con sesión SHALL poder leer las plantillas de la plataforma; solo el superadministrador SHALL gestionarlas, y cada una puede tener una clave estable única. Los miembros activos de una cadena y el superadministrador SHALL leer las plantillas del gimnasio; las gestionan el Jefe de Administradores y los administradores de sede. Nadie de otra cadena MUST verlas.

#### Scenario: Socio lee una plantilla general
- **WHEN** un socio de "Cadena Sur" consulta las plantillas
- **THEN** ve "Cuerpo completo para principiantes"

#### Scenario: Otra cadena no ve la plantilla del gimnasio
- **WHEN** un socio de "Cadena Sur" consulta las plantillas
- **THEN** no ve "Rutina de la casa" de "Cadena Norte"

#### Scenario: Entrenador intenta editar una plantilla del gimnasio
- **WHEN** un entrenador de "Cadena Norte" cambia el nombre de "Rutina de la casa"
- **THEN** el sistema lo rechaza

### Requirement: Rutinas del entrenador
Un entrenador activo SHALL poder crear, editar y borrar sus rutinas en su cadena: plantillas, que leen los miembros activos de la cadena y el superadministrador, y rutinas para asignar. Una rutina para asignar MUST ser visible solo para su entrenador, los socios con una asignación activa de ella y el Jefe de Administradores y los administradores de sede de la cadena.

#### Scenario: Socio lee la plantilla de un entrenador
- **WHEN** un socio de "Cadena Norte" consulta las plantillas
- **THEN** ve "Fuerza base 3 días" de su entrenadora

#### Scenario: Rutina para asignar sin asignación
- **WHEN** un socio sin asignación consulta las rutinas
- **THEN** no ve "Plan de Santiago · Semana 1"

#### Scenario: Otro entrenador intenta editarla
- **WHEN** otro entrenador de la cadena cambia "Fuerza base 3 días"
- **THEN** el sistema lo rechaza

### Requirement: Asignar una rutina a un socio
Un entrenador SHALL poder asignar una rutina para asignar suya, no una plantilla, a un socio que comparte una sede activa con él y le dio el consentimiento de compartir datos con el entrenador. Cada rutina SHALL tener como máximo una asignación activa por socio. El entrenador SHALL poder desactivarla; no se borra.

#### Scenario: Asignar con consentimiento
- **GIVEN** un socio de su sede que le comparte sus datos
- **WHEN** el entrenador le asigna "Plan de Santiago · Semana 1"
- **THEN** el socio ve la rutina

#### Scenario: Asignar sin consentimiento
- **GIVEN** un socio de su sede que no le comparte sus datos
- **WHEN** el entrenador intenta asignarle una rutina
- **THEN** el sistema lo rechaza

#### Scenario: Desactivar la asignación
- **WHEN** el entrenador desactiva la asignación
- **THEN** el socio deja de ver la rutina

### Requirement: El socio no edita la rutina asignada
El socio SHALL poder leer una rutina asignada y sus ejercicios mientras la asignación esté activa. El sistema MUST rechazar que el socio edite, borre o cambie los ejercicios de esa rutina.

#### Scenario: Editar la rutina asignada
- **GIVEN** "Plan de Santiago · Semana 1" asignada a un socio
- **WHEN** el socio intenta cambiarle el nombre o agregarle un ejercicio
- **THEN** el sistema lo rechaza y la rutina no cambia

### Requirement: Copiar una rutina a "Mis rutinas"
Un socio activo SHALL poder copiar a sus rutinas de una cadena una plantilla de la plataforma, una plantilla de esa cadena, una rutina asignada a él o una rutina suya. La copia MUST incluir los ejercicios no borrados con su orden, superseries y objetivos, quedar sin carpeta y recordar de qué rutina vino. Editar la copia MUST NOT cambiar el original.

#### Scenario: Copiar una plantilla general
- **WHEN** un socio copia "Cuerpo completo para principiantes"
- **THEN** obtiene una rutina propia con los mismos ejercicios, superseries y objetivos, que apunta a la plantilla

#### Scenario: Editar la copia
- **GIVEN** la copia de una rutina asignada
- **WHEN** el socio cambia sus objetivos
- **THEN** la rutina asignada no cambia

#### Scenario: Copiar una rutina que no ve
- **WHEN** un socio intenta copiar la rutina de otro socio
- **THEN** el sistema lo rechaza como inexistente

### Requirement: Cadena suspendida
Cuando la cadena está suspendida, el sistema MUST rechazar que sus miembros creen, editen, borren, copien o asignen rutinas, carpetas o ejercicios de rutina de esa cadena, y SHALL seguir permitiendo leerlos.

#### Scenario: Socio de una cadena suspendida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** un socio intenta copiar una plantilla
- **THEN** el sistema lo rechaza y sigue mostrándole sus rutinas

#### Scenario: Sin sesión
- **WHEN** un pedido sin sesión intenta leer rutinas
- **THEN** el sistema lo rechaza

### Requirement: Guardar la rutina completa
El sistema SHALL guardar en un solo paso el nombre, las notas y la lista completa de ejercicios de una rutina del socio, creándola si es nueva. Si algún ejercicio no es válido o no está permitido, MUST rechazar todo sin cambiar la rutina. Solo el dueño SHALL guardarla, con la cadena activa.

#### Scenario: Reemplazar los ejercicios
- **GIVEN** una rutina propia con tres ejercicios
- **WHEN** el socio la guarda con dos ejercicios en otro orden
- **THEN** la rutina queda con esos dos ejercicios en ese orden

#### Scenario: Un ejercicio inválido
- **WHEN** el socio guarda una rutina donde un ejercicio tiene el rango de 12 a 8 repeticiones
- **THEN** el sistema lo rechaza y la rutina no cambia

#### Scenario: Guardar una rutina asignada
- **WHEN** un socio intenta guardar cambios en una rutina que le asignaron
- **THEN** el sistema lo rechaza

### Requirement: Rutinas de la app con el nombre del entrenador
El sistema SHALL devolver, para una cadena, las rutinas no borradas que la persona puede ver, con la cantidad de ejercicios, un resumen y, en las rutinas de entrenador, su nombre y la inicial del apellido. El nombre MUST mostrarse solo a miembros activos de esa cadena.

#### Scenario: Rutina asignada con su entrenador
- **WHEN** Santiago pide sus rutinas de "Cadena Norte"
- **THEN** obtiene "Plan de Santiago · Semana 1" marcada como asignada, con el autor "Elena E."

#### Scenario: Otra cadena
- **WHEN** un socio de "Cadena Sur" pide las rutinas de "Cadena Norte"
- **THEN** no obtiene rutinas de esa cadena ni nombres de sus entrenadores

### Requirement: Asignar una plantilla a varios socios
El entrenador SHALL poder asignar en un solo paso una plantilla que puede leer, o una rutina para asignar suya, a varios socios. Por cada socio, una plantilla MUST copiarse a una rutina para asignar del entrenador, con sus ejercicios no borrados, orden, superseries y objetivos, que recuerde de qué rutina vino. Si algún socio no se puede asignar, MUST NO quedar ninguna rutina ni asignación creada.

#### Scenario: Asignar una plantilla del gimnasio a dos socios
- **WHEN** el entrenador asigna "Rutina de la casa" a dos socios que le comparten sus datos
- **THEN** se crean dos rutinas para asignar del entrenador que apuntan a "Rutina de la casa", cada una asignada a un socio

#### Scenario: Uno de los socios no se puede asignar
- **WHEN** el entrenador asigna una plantilla a un socio con consentimiento y a otro sin consentimiento
- **THEN** el sistema lo rechaza y no crea ninguna rutina ni asignación

#### Scenario: Plantilla de otra cadena
- **WHEN** un entrenador de "Cadena Sur" intenta asignar "Rutina de la casa" de "Cadena Norte"
- **THEN** el sistema lo rechaza como inexistente

### Requirement: Solo el entrenador asigna
El Jefe de Administradores y los administradores de sede MUST NO crear asignaciones ni asignar plantillas, salvo que además sean entrenadores de la cadena. SHALL poder leer las asignaciones de su alcance.

#### Scenario: Una administradora intenta asignar
- **WHEN** una administradora de sede que no es entrenadora intenta asignar una plantilla
- **THEN** el sistema lo rechaza

### Requirement: Guardar una rutina desde el panel
El sistema SHALL guardar en un solo paso el nombre, las notas y los ejercicios de una plantilla del gimnasio, o de una plantilla o rutina para asignar del entrenador, creándola si es nueva. Las del gimnasio las guardan solo el Jefe y los administradores de sede de esa cadena; las del entrenador, solo él. Ante un ejercicio inválido o no permitido, un cambio de tipo o la cadena suspendida, MUST rechazar todo sin cambiar la rutina.

#### Scenario: Administradora guarda una plantilla del gimnasio
- **WHEN** la administradora de la sede Centro guarda "Rutina de la casa" con dos ejercicios
- **THEN** la plantilla queda con esos dos ejercicios en ese orden

#### Scenario: Entrenador guarda una plantilla del gimnasio
- **WHEN** una entrenadora intenta guardar una plantilla del gimnasio
- **THEN** el sistema lo rechaza

#### Scenario: Ejercicio personal en una rutina del panel
- **WHEN** la entrenadora guarda una rutina con un ejercicio personal de un socio
- **THEN** el sistema lo rechaza y la rutina no cambia

### Requirement: Borrar una rutina para asignar
Cuando su entrenador borra una rutina para asignar, el sistema MUST marcarla como borrada y desactivar en el mismo paso sus asignaciones activas, con su fecha. Los socios MUST dejar de verla, y las copias que hayan hecho a "Mis rutinas" MUST NO cambiar.

#### Scenario: Borrar una rutina asignada
- **GIVEN** "Plan de Santiago · Semana 1" asignada a Santiago, que además la copió
- **WHEN** la entrenadora la borra
- **THEN** la asignación queda inactiva, Santiago deja de ver la rutina asignada y conserva su copia
