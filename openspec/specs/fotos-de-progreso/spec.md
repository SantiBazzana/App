# fotos-de-progreso Specification

## Purpose

TBD - created by archiving change c-34-medidas-corporales-fotos-progreso. Update Purpose after archive.

## Requirements

### Requirement: Fotos por fecha con pose
El socio SHALL poder agregar fotos de progreso con fecha y pose opcional (frente, perfil o espalda), sacadas con la cámara o elegidas de la galería. MUST haber como máximo 3 fotos por persona, cadena y fecha (`DEMASIADAS_FOTOS_FECHA`) y una sola por pose y fecha (`POSE_REPETIDA`).

#### Scenario: Tres poses
- **GIVEN** una socia con el consentimiento de medidas corporales vigente
- **WHEN** agrega hoy una foto de frente, una de perfil y una de espalda
- **THEN** ve las tres en la fecha de hoy con su pose

#### Scenario: Cuarta foto
- **GIVEN** un socio con 3 fotos de hoy
- **WHEN** intenta agregar otra para hoy
- **THEN** se rechaza con `DEMASIADAS_FOTOS_FECHA`

### Requirement: Fotos siempre privadas
Las fotos de progreso MUST verse solo por su titular, con membresía de socio en esa cadena y el consentimiento `medidas_corporales` vigente (RN-PR-06). Ningún entrenador, administrador, jefe, superadministrador, profesional invitado ni enlace o informe compartido MUST poder leer la fila ni el archivo. Los archivos MUST guardarse en el bucket privado `fotos-progreso` y servirse con URL firmada de hasta 10 minutos.

#### Scenario: Superadministrador
- **WHEN** el superadministrador consulta `foto_progreso` o pide el archivo de una foto de progreso
- **THEN** no obtiene la fila ni el archivo

#### Scenario: Archivo de otro socio
- **GIVEN** un socio que conoce la ruta de una foto de otro
- **WHEN** pide una URL firmada para esa ruta
- **THEN** se rechaza

### Requirement: Foto reducida y sin metadatos
La app MUST reducir la foto a un lado mayor de 1600 px y volver a codificarla en JPEG antes de subirla, sin metadatos EXIF (ubicación incluida). El bucket MUST rechazar archivos que no sean JPEG o pesen más de 2 MB.

#### Scenario: Foto con ubicación
- **WHEN** un socio sube una foto de la galería que tenía la ubicación en sus metadatos
- **THEN** el archivo guardado no tiene metadatos de ubicación

### Requirement: Subida fallida y archivos huérfanos
Si la subida del archivo falla, la app SHALL borrar la foto registrada y avisar. Las fotos que a las 24 horas siguen sin confirmar (registradas, con o sin archivo) MUST borrarse junto con su archivo.

#### Scenario: Se corta la red al subir
- **WHEN** se corta la conexión mientras se sube una foto de progreso
- **THEN** la app avisa que no se pudo guardar y la foto no queda en la lista

### Requirement: Borrar una foto
El socio SHALL poder borrar una foto de progreso; MUST borrarse la fila y el archivo.

#### Scenario: Borrar
- **WHEN** un socio borra su foto de perfil de hoy
- **THEN** deja de verla y el archivo ya no está en el bucket

### Requirement: Comparar dos fechas
La app SHALL permitir elegir dos fechas con fotos y verlas lado a lado, con la misma pose cuando ambas la tienen, con la fecha y, si hay medición ese día, el peso en la unidad del socio.

#### Scenario: Antes y después
- **GIVEN** un socio con fotos de frente del 1 de septiembre y del 1 de diciembre, y mediciones de peso esos días
- **WHEN** compara esas dos fechas
- **THEN** ve las dos fotos de frente lado a lado con su fecha y su peso

### Requirement: Fotos para mayores de edad
Según la decisión D3 del diseño, la base MUST rechazar el alta de fotos de progreso de quien tiene menos de 18 años o no tiene fecha de nacimiento en esa cadena (`FOTOS_SOLO_MAYORES`, `FALTA_FECHA_NACIMIENTO`), aun con autorización del tutor, y la app SHALL explicarlo en lugar de ofrecer agregar fotos.

#### Scenario: Socio de 16 años
- **GIVEN** un socio de 16 años con autorización del tutor y el consentimiento de medidas vigente
- **WHEN** abre Fotos
- **THEN** ve que las fotos de progreso son solo para mayores de 18 y no puede agregar ninguna

### Requirement: Fotos solo con conexión
Ver y agregar fotos de progreso SHALL necesitar conexión. Sin conexión, la app MUST avisarlo.

#### Scenario: Sin red
- **WHEN** un socio sin conexión abre Fotos
- **THEN** ve el aviso de que necesita conexión
