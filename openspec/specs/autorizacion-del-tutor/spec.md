# autorizacion-del-tutor Specification

## Purpose

Define cómo un socio menor de 18 años pide la autorización de su madre, padre o tutor para el registro nutricional, cómo el tutor la otorga o la revoca, y qué datos se guardan y quién los ve.

## Requirements

### Requirement: Pedido por email
Un socio menor de 18 años sin autorización SHALL poder pedirla cargando el email de su tutor. El sistema MUST rechazar el email de la propia cuenta, incluidas sus variantes con `+etiqueta`. El mail MUST NOT contener datos de salud ni más datos del socio que su nombre y la cadena.

#### Scenario: Pedido enviado
- **GIVEN** una socia de 15 años de "Cadena Norte" sin autorización
- **WHEN** carga el email de su madre y envía el pedido
- **THEN** sale un mail con la marca de la cadena y un enlace, y la app muestra que está pendiente

#### Scenario: Su propio email
- **WHEN** el menor carga su email, o su email con `+mama`
- **THEN** el pedido se rechaza y no sale ningún mail

#### Scenario: Un adulto
- **WHEN** un socio de 30 años intenta pedir una autorización
- **THEN** el pedido se rechaza

### Requirement: Límite de envíos
El sistema MUST limitar los pedidos por email a 3 por socio y cadena cada 24 horas. Un pedido nuevo SHALL anular el enlace anterior.

#### Scenario: Cuarto envío
- **WHEN** un socio pide el cuarto envío en el día
- **THEN** se rechaza y no sale ningún mail

#### Scenario: Reenvío
- **WHEN** el socio reenvía el pedido y el tutor abre el primer enlace
- **THEN** ese enlace ya no sirve

### Requirement: Enlace de un solo uso
El enlace SHALL vencer a las 72 horas y servir para una sola respuesta. El sistema MUST guardar solo el hash del token. Abrir la página MUST NOT autorizar nada. Un enlace inexistente, vencido, usado o anulado SHALL mostrar el mismo mensaje.

#### Scenario: Antivirus del correo
- **WHEN** un sistema abre el enlace sin enviar el formulario
- **THEN** no se autoriza nada y el enlace sigue sirviendo

#### Scenario: Enlace vencido o usado
- **WHEN** alguien abre un enlace vencido o ya respondido
- **THEN** ve que el enlace no sirve y no puede autorizar

### Requirement: Autorización por el tutor
La página pública SHALL pedir al tutor su nombre y apellido, su vínculo y una declaración expresa de que es mayor de edad y responsable del menor, sin crear cuenta. SHALL explicar qué habilita, incluido el análisis de fotos de platos con IA, y que no da acceso a los datos.

#### Scenario: El tutor autoriza
- **WHEN** completa nombre y vínculo, marca la declaración y confirma
- **THEN** la nutrición queda autorizada en esa cadena y recibe un mail de confirmación con un enlace para revocar

#### Scenario: El tutor no autoriza
- **WHEN** elige no autorizar
- **THEN** no se autoriza nada y el enlace deja de servir

#### Scenario: Sin declaración
- **WHEN** confirma sin marcar la declaración
- **THEN** se rechaza y no se autoriza nada

### Requirement: Autorización en la recepción
La app SHALL mostrar al menor un código con su QR, válido 30 minutos y de un solo uso. El Jefe de Administradores o un admin de una sede del socio SHALL poder cargarlo en el panel, ver nombre y fecha de nacimiento del socio y registrar nombre y vínculo del tutor que firmó.

#### Scenario: Admin de su sede
- **WHEN** el admin de su sede carga el código y registra al tutor que firmó
- **THEN** la nutrición queda autorizada y consta quién la validó y en qué sede

#### Scenario: Admin de otra sede
- **WHEN** un admin de una sede donde el socio no está carga el código
- **THEN** se rechaza sin mostrar datos del socio

#### Scenario: Entrenador o socio
- **WHEN** un entrenador o el propio menor intenta validar el código
- **THEN** se rechaza

#### Scenario: Código vencido
- **WHEN** se carga un código de hace más de 30 minutos
- **THEN** se rechaza

### Requirement: Qué habilita la autorización
La autorización SHALL permitir que el socio active el registro nutricional en esa cadena; MUST NOT activarlo por él, valer en otra cadena ni habilitar "bajar grasa".

#### Scenario: Después de autorizar
- **WHEN** el menor autorizado abre Nutrición
- **THEN** puede activar el registro nutricional

#### Scenario: Otra cadena
- **GIVEN** un menor autorizado en "Cadena Norte"
- **WHEN** abre Nutrición en "Cadena Sur"
- **THEN** sigue bloqueada

### Requirement: Revocación
El tutor SHALL poder revocar desde el enlace del mail de confirmación, y el Jefe o un admin de sede del socio a pedido del tutor. Revocar MUST cortar en la consulta siguiente el registro nutricional y las fotos con IA, sin borrar lo registrado. El menor MUST NOT poder revocar ni restaurar la autorización.

#### Scenario: El tutor revoca
- **WHEN** el tutor confirma la revocación
- **THEN** el menor ve Nutrición bloqueada y conserva su derecho a exportar y borrar sus datos

### Requirement: Datos del tutor reservados
Los pedidos y los datos del tutor MUST NOT ser legibles de forma directa por ningún usuario. El socio SHALL ver solo el estado de su pedido y el email enmascarado. El gimnasio MUST NOT ver el email del tutor.

#### Scenario: Consulta directa
- **WHEN** un socio o un admin consulta las tablas de pedidos o autorizaciones
- **THEN** no obtiene ninguna fila

### Requirement: Perfil social de menores
Un socio menor de 18 SHALL poder activar el perfil social solo con la autorización vigente de su tutor en esa cadena. Si el tutor revoca la autorización, la base MUST borrar lo social del menor en esa cadena igual que al retirar el consentimiento `perfil_social`.

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 15 años sin autorización del tutor
- **WHEN** intenta activar el perfil social por RPC
- **THEN** la base lo rechaza con `REQUIERE_AUTORIZACION_TUTOR`

#### Scenario: Sin fecha de nacimiento
- **GIVEN** un socio sin fecha de nacimiento cargada
- **WHEN** intenta activar el perfil social
- **THEN** la base lo rechaza con `FALTA_FECHA_NACIMIENTO` y la app pide la fecha

#### Scenario: Revocación
- **GIVEN** un menor autorizado con perfil social y publicaciones
- **WHEN** el tutor revoca la autorización
- **THEN** se borran su perfil social, sus publicaciones, seguimientos y bloqueos en esa cadena
