# mails-transaccionales Specification

## Purpose

Envío de mails transaccionales (invitaciones, bienvenida, y más adelante la autorización del tutor) con la marca de cada cadena, detrás de un proveedor intercambiable y con sus secretos solo en el servidor.

## Requirements

### Requirement: Mails con la marca de la cadena
Cada mail transaccional SHALL mostrar el nombre de la app de la cadena, su logo si lo tiene, y su color de acento en el botón principal. Cada mail MUST tener una versión en texto plano. Los textos MUST estar en español rioplatense. Cualquier dato cargado por personas (nombres, nombre de la cadena) MUST escaparse para que no pueda inyectar HTML.

#### Scenario: Invitación de "Cadena Norte"
- **WHEN** se manda una invitación de "Cadena Norte" a Ana
- **THEN** el mail dice "Hola, Ana", muestra el nombre y el logo de la app de la cadena, el código y un botón con el acento de la cadena

#### Scenario: Nombre con HTML
- **WHEN** el nombre de la persona es `<b>Ana</b>`
- **THEN** el mail muestra ese texto literal, sin interpretarlo como HTML

#### Scenario: Cadena sin logo
- **WHEN** la cadena no tiene logo
- **THEN** el mail muestra el nombre de la app en texto

### Requirement: Proveedor intercambiable
El envío SHALL funcionar con el proveedor de producción (Resend) o con el capturador de mails del entorno local, sin cambiar el código que manda los mails. En desarrollo, sin configuración, MUST usarse el capturador local.

#### Scenario: Desarrollo local
- **GIVEN** el entorno local sin clave de proveedor
- **WHEN** se manda una invitación
- **THEN** el mail aparece en el capturador de mails local

### Requirement: Secretos solo en el servidor
La clave del proveedor de mails SHALL vivir solo en las variables de entorno del servidor. MUST NO llegar al navegador ni a la app móvil. En producción, si falta la clave o el remitente, el sistema MUST NO mandar ningún mail y MUST informar un error de configuración.

#### Scenario: Producción sin clave
- **GIVEN** el panel en producción sin la clave de Resend
- **WHEN** se confirma un lote de invitaciones
- **THEN** las invitaciones quedan como "sin enviar" con un error de configuración y no sale ningún mail

#### Scenario: Código del navegador
- **WHEN** se inspecciona el código que el panel le manda al navegador
- **THEN** no contiene la clave del proveedor de mails ni la service role

### Requirement: Mail de invitación a un profesional
El mail de invitación SHALL decir quién invita, a qué cadena pertenece, qué podrá ver, si podrá editar metas y hasta cuándo, con un botón a la web de profesionales y una versión en texto plano. MUST NOT incluir datos de salud ni nutrición del socio. El nombre de quien invita MUST escaparse. Si el envío falla, la invitación queda «sin enviar» y MUST poder reenviarse.

#### Scenario: Invitación de Ana
- **WHEN** Ana invita a su nutricionista a ver comidas y editar metas por 90 días
- **THEN** el mail dice «Ana te invitó…», lista esas secciones y el vencimiento, y tiene un botón con el acento de la cadena

#### Scenario: Falla del proveedor
- **WHEN** el proveedor de mails devuelve error
- **THEN** la invitación figura «sin enviar» y la app ofrece reenviar
