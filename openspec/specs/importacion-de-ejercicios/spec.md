# importacion-de-ejercicios Specification

## Purpose

Cómo entran la biblioteca global de ejercicios y las plantillas generales de la plataforma: contenido propio en español rioplatense (al menos 300 ejercicios que cubren todos los músculos, equipamientos y tipos, sin imágenes por ahora), su revisión antes de cargar y la carga idempotente por clave, que no revive bajas del superadmin, no toca la foto ni cambia el tipo de un ejercicio existente (C-10).

## Requirements

### Requirement: Contenido de la biblioteca global
La biblioteca global versionada SHALL tener al menos 300 ejercicios. Cada músculo permitido SHALL ser el músculo primario de al menos un ejercicio, y cada equipamiento y cada tipo de ejercicio SHALL aparecer en al menos uno. Cada ejercicio MUST tener clave estable, nombre, equipamiento, músculo primario, tipo, instrucciones y errores comunes, escritos en español rioplatense y propios de la plataforma. La primera versión MUST NOT traer imágenes.

#### Scenario: Biblioteca completa
- **WHEN** se revisa la biblioteca versionada
- **THEN** tiene 300 ejercicios o más y cubre los 19 músculos, los 12 equipamientos y los 8 tipos

#### Scenario: Falta un músculo
- **WHEN** ningún ejercicio de la biblioteca tiene "Cuello" como músculo primario
- **THEN** la revisión falla e indica el músculo que falta

#### Scenario: Ejercicio sin instrucciones
- **WHEN** un ejercicio de la biblioteca no tiene instrucciones o errores comunes
- **THEN** la revisión falla e indica la clave del ejercicio

### Requirement: Claves y nombres sin duplicar
Cada ejercicio de la biblioteca MUST tener una clave única en minúsculas con guiones y un nombre único sin distinguir acentos ni mayúsculas. Los ejercicios del seed de desarrollo MUST conservar su clave y su nombre en la biblioteca.

#### Scenario: Nombre repetido con otro acento
- **WHEN** la biblioteca tiene "Jalón al pecho en polea" y "Jalon al pecho en polea"
- **THEN** la revisión falla e indica los dos ejercicios

#### Scenario: Ejercicio del seed
- **WHEN** se revisa la biblioteca
- **THEN** incluye "press-de-banca" con el nombre "Press de banca", igual que el seed

### Requirement: Plantillas generales
La biblioteca SHALL incluir las plantillas generales Torso/Pierna (dos días), Empuje/Tracción/Pierna (tres días) y Cuerpo completo para principiantes, cada una con una clave estable de rutina. Cada ejercicio de una plantilla MUST existir en la biblioteca y sus objetivos MUST corresponder a su tipo: repeticiones para los de repeticiones, duración para los de tiempo y distancia para los de distancia.

#### Scenario: Plantilla con un ejercicio inexistente
- **WHEN** una plantilla nombra una clave de ejercicio que no está en la biblioteca
- **THEN** la revisión falla e indica la plantilla y la clave

#### Scenario: Objetivo que no corresponde al tipo
- **WHEN** una plantilla pide repeticiones para "Plancha", que es de duración
- **THEN** la revisión falla e indica la plantilla y el ejercicio

### Requirement: Carga idempotente de ejercicios
La carga SHALL insertar los ejercicios nuevos y actualizar los existentes por su clave. Cargar dos veces la misma biblioteca MUST NOT duplicar ejercicios. La carga MUST NOT revivir un ejercicio que el superadministrador dio de baja, MUST NOT cambiar su foto y MUST NOT cambiar el tipo de un ejercicio existente; en ese caso informa la clave para que lo decida una persona. Solo la service role MUST poder ejecutarla.

#### Scenario: Segunda carga
- **WHEN** se carga la biblioteca dos veces seguidas
- **THEN** la segunda carga no inserta ninguno y la cantidad de ejercicios globales no cambia

#### Scenario: Ejercicio dado de baja
- **WHEN** el superadministrador dio de baja un ejercicio global y se vuelve a cargar la biblioteca
- **THEN** el ejercicio sigue dado de baja y la carga lo informa como omitido

#### Scenario: Cambio de tipo
- **WHEN** la biblioteca cambia el tipo de un ejercicio que ya existe en la base
- **THEN** la carga actualiza los demás datos, deja el tipo como estaba e informa la clave

#### Scenario: Usuario sin service role
- **WHEN** un socio o el superadministrador llaman a la función de carga
- **THEN** la base rechaza la llamada

### Requirement: Carga idempotente de plantillas
La carga SHALL insertar o actualizar cada plantilla general por su clave de rutina y dejar sus ejercicios exactamente como en la biblioteca, en el mismo orden y con los mismos objetivos. Cargar dos veces MUST NOT duplicar plantillas ni sus ejercicios. Las copias que los socios ya hicieron de una plantilla MUST NOT cambiar. Solo la service role MUST poder ejecutarla.

#### Scenario: Plantilla del seed
- **WHEN** se cargan las plantillas sobre la base con el seed de desarrollo
- **THEN** "torso-pierna-torso" sigue siendo una sola rutina y sus ejercicios son los de la biblioteca

#### Scenario: Copia de un socio
- **WHEN** un socio copió una plantilla general y después se recarga con otros ejercicios
- **THEN** la copia del socio conserva sus ejercicios
