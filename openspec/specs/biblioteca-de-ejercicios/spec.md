# biblioteca-de-ejercicios Specification

## Purpose

Define los ejercicios de la plataforma, del gimnasio y personales: quién los ve, quién los crea, edita, duplica y borra, y cómo se buscan sin acentos y con filtros, respetando el aislamiento entre cadenas.

## Requirements

### Requirement: Tres ámbitos de ejercicio
Todo ejercicio SHALL tener exactamente un ámbito: global (de la plataforma, sin cadena ni dueño), del gimnasio (de una cadena, sin dueño) o personal (de una persona dentro de una cadena). El sistema MUST rechazar un ejercicio cuyo ámbito no coincida con la cadena y el dueño cargados.

#### Scenario: Ejercicio personal sin dueño
- **WHEN** se intenta guardar un ejercicio de ámbito personal sin persona dueña
- **THEN** el sistema lo rechaza

#### Scenario: Ejercicio global con cadena
- **WHEN** se intenta guardar un ejercicio global asociado a "Cadena Norte"
- **THEN** el sistema lo rechaza

### Requirement: Datos válidos del ejercicio
El sistema MUST aplicar en la base las mismas reglas que la validación compartida: nombre de 1 a 80 caracteres sin espacios en los extremos, equipamiento, músculo primario y tipo dentro de sus listas, y músculos secundarios sin repetir y sin el primario. Instrucciones, errores comunes e imagen o video son opcionales.

#### Scenario: Secundario igual al primario
- **WHEN** un socio crea un ejercicio con músculo primario "Pecho" y secundarios "Pecho" y "Tríceps"
- **THEN** el sistema lo rechaza

#### Scenario: Equipamiento inexistente
- **WHEN** se intenta guardar un ejercicio con un equipamiento que no está en la lista
- **THEN** el sistema lo rechaza

### Requirement: Biblioteca global
Todos los usuarios con sesión SHALL poder leer los ejercicios globales. Solo el superadministrador SHALL poder crearlos, editarlos y borrarlos. Cada ejercicio global SHALL poder tener una clave estable única que permite recargar la biblioteca sin duplicarla.

#### Scenario: Socio lee la biblioteca global
- **WHEN** un socio de "Cadena Sur" consulta los ejercicios
- **THEN** ve los ejercicios globales

#### Scenario: Jefe de Administradores intenta editar un global
- **WHEN** el Jefe de Administradores de "Cadena Norte" cambia el nombre de un ejercicio global
- **THEN** el sistema lo rechaza

#### Scenario: Clave global repetida
- **WHEN** se intenta crear un segundo ejercicio global con una clave que ya existe
- **THEN** el sistema lo rechaza

### Requirement: Ejercicios del gimnasio
Los miembros activos de una cadena SHALL poder leer los ejercicios del gimnasio de esa cadena. El Jefe de Administradores y los administradores de sede de esa cadena SHALL poder crearlos, editarlos y borrarlos. El superadministrador SHALL poder leerlos. Nadie de otra cadena MUST poder verlos ni modificarlos.

#### Scenario: Admin de sede crea un ejercicio del gimnasio
- **WHEN** un administrador de sede de "Cadena Norte" crea "Sentadilla búlgara en cajón" para su cadena
- **THEN** todos los socios de "Cadena Norte" lo ven en la biblioteca

#### Scenario: Otra cadena no lo ve
- **WHEN** un socio de "Cadena Sur" consulta los ejercicios
- **THEN** no ve los ejercicios del gimnasio de "Cadena Norte"

#### Scenario: Entrenador intenta crear uno
- **WHEN** un entrenador de "Cadena Norte" intenta crear un ejercicio del gimnasio
- **THEN** el sistema lo rechaza

### Requirement: Ejercicios personales
Un miembro activo de una cadena SHALL poder crear, editar y borrar sus propios ejercicios personales en esa cadena. Un ejercicio personal MUST ser visible solo para su dueño y solo dentro de la cadena donde lo creó: ni otros socios, ni el staff, ni el superadministrador MUST poder leerlo.

#### Scenario: Otro socio no lo ve
- **WHEN** un socio de "Cadena Norte" consulta los ejercicios
- **THEN** no ve los ejercicios personales de otro socio de esa cadena

#### Scenario: La misma persona en otra cadena
- **GIVEN** una persona que es socia de "Cadena Norte" y de "Cadena Sur" y creó un ejercicio personal en "Cadena Norte"
- **WHEN** consulta los ejercicios de "Cadena Sur"
- **THEN** no ve ese ejercicio personal

#### Scenario: El admin no ve personales
- **WHEN** el Jefe de Administradores de "Cadena Norte" consulta los ejercicios
- **THEN** no ve los ejercicios personales de los socios

### Requirement: Ámbito y dueño no cambian
Después de crear un ejercicio, el sistema MUST impedir cambiarle el ámbito, la cadena o el dueño.

#### Scenario: Convertir un personal en del gimnasio
- **WHEN** un socio intenta cambiar el ámbito de su ejercicio personal a "del gimnasio"
- **THEN** el sistema lo rechaza

### Requirement: Borrado lógico
Borrar un ejercicio SHALL marcarlo como borrado sin eliminarlo, para no romper rutinas ni historiales que lo usan. Los ejercicios borrados MUST NOT aparecer en la búsqueda y su nombre MUST quedar libre para otro ejercicio del mismo ámbito y dueño.

#### Scenario: Borrar un ejercicio personal
- **WHEN** un socio borra su ejercicio "Remo con toalla"
- **THEN** deja de aparecer en su búsqueda y puede crear otro con el mismo nombre

#### Scenario: Borrado físico
- **WHEN** un socio intenta eliminar definitivamente un ejercicio
- **THEN** el sistema lo rechaza

### Requirement: Nombres únicos por ámbito y dueño
El sistema MUST rechazar dos ejercicios no borrados con el mismo nombre, sin distinguir mayúsculas ni acentos, dentro del mismo ámbito y dueño: la biblioteca global, una cadena o una persona en una cadena.

#### Scenario: Mismo nombre con otros acentos
- **GIVEN** un ejercicio personal "Press de banca inclinado"
- **WHEN** el mismo socio crea "press de BANCA inclinádo" en la misma cadena
- **THEN** el sistema lo rechaza

#### Scenario: Mismo nombre en otro ámbito
- **GIVEN** un ejercicio global "Press de banca"
- **WHEN** un socio crea un ejercicio personal "Press de banca"
- **THEN** el sistema lo acepta

### Requirement: Duplicar un ejercicio
Un miembro activo de una cadena SHALL poder duplicar cualquier ejercicio que puede ver. La copia MUST ser un ejercicio personal suyo en esa cadena, editable, que recuerda de qué ejercicio vino. Si el nombre ya está usado, la copia recibe el sufijo " (copia)" o " (copia N)".

#### Scenario: Duplicar un global
- **WHEN** un socio duplica el ejercicio global "Press de banca"
- **THEN** obtiene un ejercicio personal "Press de banca" que apunta al original y puede editarlo

#### Scenario: Duplicar dos veces
- **GIVEN** un socio que ya duplicó "Press de banca"
- **WHEN** lo duplica otra vez
- **THEN** la nueva copia se llama "Press de banca (copia)"

#### Scenario: Duplicar uno que no ve
- **WHEN** un socio intenta duplicar un ejercicio personal de otra persona
- **THEN** el sistema lo rechaza como inexistente

### Requirement: Cadena suspendida
Cuando la cadena está suspendida, el sistema MUST rechazar que sus miembros creen, editen, borren o dupliquen ejercicios del gimnasio o personales de esa cadena, y SHALL seguir permitiendo leerlos.

#### Scenario: Socio de una cadena suspendida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** un socio intenta crear un ejercicio personal
- **THEN** el sistema lo rechaza y sigue mostrándole sus ejercicios

### Requirement: Búsqueda sin acentos con filtros
El sistema SHALL buscar, en una cadena, los ejercicios que la persona puede ver (globales, del gimnasio y sus personales), por nombre sin distinguir mayúsculas ni acentos, con filtros opcionales de uno o más equipamientos y uno o más músculos (primario o secundario), paginados. Primero aparecen los nombres que empiezan con el texto buscado.

#### Scenario: Búsqueda sin acentos
- **WHEN** un socio busca "biceps martillo"
- **THEN** encuentra "Curl de bíceps martillo"

#### Scenario: Filtro por equipamiento y músculo
- **WHEN** un socio busca sin texto con equipamiento "Mancuerna" y músculo "Hombros"
- **THEN** obtiene solo ejercicios con mancuerna que trabajan hombros como músculo primario o secundario

#### Scenario: La búsqueda respeta el aislamiento
- **WHEN** un socio de "Cadena Sur" busca un nombre que solo existe como ejercicio del gimnasio de "Cadena Norte"
- **THEN** no obtiene resultados

#### Scenario: Sin sesión
- **WHEN** un pedido sin sesión intenta buscar ejercicios
- **THEN** el sistema lo rechaza

### Requirement: Foto del ejercicio personal
El sistema SHALL guardar las fotos de los ejercicios personales en un almacenamiento privado, solo imágenes JPEG, PNG o WebP de 5 MB como máximo, en la ruta `<cadena>/<persona>/<archivo>`. Subir o borrar MUST estar permitido solo a la persona dueña de la ruta, mientras sea miembro activo de esa cadena y la cadena esté activa.

#### Scenario: Subir la foto de un ejercicio propio
- **GIVEN** un socio activo de "Cadena Norte"
- **WHEN** sube una foto JPEG a su carpeta de esa cadena
- **THEN** el sistema la acepta

#### Scenario: Subir en la carpeta de otro
- **WHEN** un socio intenta subir una foto en la carpeta de otra persona
- **THEN** el sistema lo rechaza

#### Scenario: Subir en otra cadena
- **WHEN** un socio de "Cadena Norte" intenta subir una foto en una carpeta de "Cadena Sur"
- **THEN** el sistema lo rechaza

#### Scenario: Archivo no permitido
- **WHEN** un socio intenta subir un PDF o una imagen de más de 5 MB
- **THEN** el sistema lo rechaza

#### Scenario: Cadena suspendida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** un socio intenta subir una foto en esa cadena
- **THEN** el sistema lo rechaza

### Requirement: Quién ve la foto del ejercicio
Ver una foto SHALL estar permitido a su dueño y a quien puede ver un ejercicio no borrado que la usa. Las fotos MUST servirse solo con enlaces firmados de vida corta.

#### Scenario: Ver la foto de un personal ajeno
- **WHEN** un socio intenta leer la foto del ejercicio personal de otra persona
- **THEN** el sistema lo rechaza

#### Scenario: La copia muestra la foto del original
- **GIVEN** un ejercicio con foto que un socio puede ver
- **WHEN** lo duplica y abre la copia
- **THEN** ve la misma foto

#### Scenario: Cadena suspendida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** un socio abre uno de sus ejercicios con foto
- **THEN** sigue viendo la foto

### Requirement: El entrenador ve los ejercicios personales de un entrenamiento compartido
El sistema SHALL permitir que un entrenador lea un ejercicio personal de un socio cuando ese ejercicio aparece en un entrenamiento que el entrenador puede ver. Fuera de ese caso, el ejercicio personal MUST seguir siendo visible solo para su dueño.

#### Scenario: Entrenamiento compartido con un ejercicio personal
- **GIVEN** un socio de "Cadena Norte" que comparte sus datos con su entrenadora y tiene el ejercicio personal "Remo con banda en casa"
- **AND** un entrenamiento visible para su entrenadora que usa ese ejercicio
- **WHEN** la entrenadora consulta los ejercicios de ese entrenamiento
- **THEN** ve "Remo con banda en casa"

#### Scenario: Ejercicio personal fuera de un entrenamiento compartido
- **GIVEN** un socio con el ejercicio personal "Remo con banda en casa" que no aparece en ningún entrenamiento visible para su entrenadora
- **WHEN** la entrenadora busca ejercicios
- **THEN** no ve "Remo con banda en casa"

### Requirement: Limpieza de fotos huérfanas
El sistema SHALL borrar periódicamente (al menos una vez por día) las fotos de ejercicios personales que ningún ejercicio no borrado usa y que se subieron hace más de 24 horas. MUST NOT borrar una foto que use algún ejercicio no borrado, aunque sea una copia de otro.

#### Scenario: Foto subida y nunca guardada
- **GIVEN** una foto subida hace más de 24 horas que ningún ejercicio usa
- **WHEN** corre la limpieza
- **THEN** la foto se borra

#### Scenario: Foto recién subida
- **GIVEN** una foto subida hace menos de 24 horas que todavía ningún ejercicio usa
- **WHEN** corre la limpieza
- **THEN** la foto se conserva

#### Scenario: Foto de un ejercicio borrado
- **GIVEN** una foto que solo usaba un ejercicio que se borró
- **WHEN** corre la limpieza
- **THEN** la foto se borra

#### Scenario: Foto compartida por una copia
- **GIVEN** una foto cuyo ejercicio original se borró pero que usa una copia no borrada
- **WHEN** corre la limpieza
- **THEN** la foto se conserva

#### Scenario: Llamada sin la clave de la tarea
- **WHEN** alguien llama a la limpieza sin la clave de la tarea programada
- **THEN** el sistema la rechaza y no borra nada
