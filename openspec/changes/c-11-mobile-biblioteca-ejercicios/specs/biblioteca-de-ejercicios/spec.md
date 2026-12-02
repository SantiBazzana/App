## ADDED Requirements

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
