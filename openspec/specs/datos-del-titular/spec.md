# datos-del-titular Specification

## Purpose

Derechos del titular sobre sus datos en una cadena: exportarlos en un JSON descargable por un enlace de 15 minutos (el archivo se borra a las 24 h) y borrar su cuenta, con reingreso reciente y la palabra BORRAR verificados en el servidor. Se borra todo, sin anonimizar; la cuenta de acceso solo se elimina si no queda en otra cadena, y el personal de la cadena no puede usar este borrado (C-25).

## Requirements

### Requirement: Exportar mis datos de la cadena
La app SHALL permitir, desde Perfil > Privacidad, pedir un archivo JSON con todos los datos del socio en la cadena de esa app: identidad y consentimientos, entrenamiento (con rutinas, récords, comentarios recibidos, participaciones en desafíos y logros) y nutrición (con alimentos y recetas propios, también los dados de baja). MUST incluirlos aunque haya retirado un consentimiento, y MUST NO incluir datos de otras cadenas ni de otras personas.

#### Scenario: Exportación completa
- **GIVEN** una socia de "Cadena Norte" con entrenamientos, comidas, una receta propia y metas
- **WHEN** pide exportar sus datos
- **THEN** recibe un archivo con cada una de esas tablas y sus filas

#### Scenario: Consentimiento de nutrición retirado
- **GIVEN** una socia que retiró el consentimiento de nutrición
- **WHEN** exporta sus datos
- **THEN** el archivo incluye igual sus comidas registradas antes

#### Scenario: Socia de dos cadenas
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur"
- **WHEN** exporta desde la app de "Cadena Norte"
- **THEN** el archivo no contiene nada de "Cadena Sur"

#### Scenario: Desafíos y logros
- **GIVEN** un socio que participó en un desafío con alias y ganó dos logros
- **WHEN** exporta sus datos
- **THEN** el archivo incluye su participación, con el alias y el progreso, y los dos logros, sin datos de otros participantes

### Requirement: Entrega del archivo exportado
El servidor SHALL guardar el archivo en un bucket privado y SHALL entregarlo con un enlace firmado que vence a los 15 minutos. Las fotos de entrenamiento SHALL figurar en el archivo con un enlace firmado con el mismo vencimiento. El archivo MUST borrarse del bucket a las 24 horas, como máximo una hora más tarde. Solo el titular MUST poder pedir la exportación de sus datos.

#### Scenario: Enlace vencido
- **WHEN** el socio abre el enlace 20 minutos después de pedirlo
- **THEN** el enlace no funciona y puede pedir una exportación nueva

#### Scenario: Limpieza
- **GIVEN** un archivo exportado hace 25 horas
- **WHEN** corre la limpieza programada
- **THEN** el archivo ya no está en el bucket

#### Scenario: Pedido sin sesión
- **WHEN** alguien llama a la exportación sin una sesión válida
- **THEN** el servidor la rechaza y no genera ningún archivo

### Requirement: Datos sin sincronizar al exportar
La app SHALL avisar antes de exportar o borrar cuando el teléfono tiene entrenamientos sin sincronizar, porque el servidor solo conoce lo sincronizado.

#### Scenario: Entrenamiento pendiente
- **GIVEN** un entrenamiento guardado en el teléfono que todavía no se subió
- **WHEN** el socio abre "Exportar mis datos"
- **THEN** ve el aviso de que ese entrenamiento no va a estar en el archivo hasta que se sincronice

### Requirement: Borrar mi cuenta en la cadena
La app SHALL permitir, desde Perfil > Privacidad, borrar la cuenta del socio en la cadena de esa app. Antes MUST explicar qué se borra y que no se puede deshacer, y MUST ofrecer exportar primero.

#### Scenario: Antes de borrar
- **WHEN** el socio toca "Borrar mi cuenta"
- **THEN** ve qué se va a borrar, que no se puede deshacer y el botón para exportar primero

### Requirement: Alcance del borrado
El borrado MUST eliminar, en una sola operación, todos los datos del titular en esa cadena (con la membresía, el perfil de la cadena y los consentimientos), sus fotos de entrenamiento de esa cadena y sus fotos de comida de esa cadena con sus análisis. MUST NO conservar copias anonimizadas para métricas (PA-15). Los datos de otras cadenas y de otras personas MUST quedar intactos.

#### Scenario: Borrado completo
- **GIVEN** un socio de "Cadena Norte" con entrenamientos con foto, comidas, fotos de comida analizadas y recetas propias
- **WHEN** confirma el borrado
- **THEN** no queda ninguna fila suya de "Cadena Norte" en la base ni ninguna foto suya de esos entrenamientos o de sus comidas en los buckets

#### Scenario: Otra cadena intacta
- **GIVEN** un socio de "Cadena Norte" y "Cadena Sur"
- **WHEN** borra su cuenta desde la app de "Cadena Norte"
- **THEN** sigue pudiendo ingresar a la app de "Cadena Sur" con todos sus datos de ahí

#### Scenario: Última cadena
- **GIVEN** un socio que solo es miembro de "Cadena Norte"
- **WHEN** borra su cuenta
- **THEN** su usuario de Auth también se borra y el mismo email puede registrarse de nuevo como una persona nueva

#### Scenario: Otros socios
- **WHEN** un socio borra su cuenta
- **THEN** los entrenamientos, comidas y rutinas de los demás socios de la cadena no cambian

#### Scenario: Participante de un desafío
- **GIVEN** un socio que figura en el ranking de un desafío terminado
- **WHEN** confirma el borrado
- **THEN** su fila desaparece del ranking y no queda ninguna participación ni logro suyo de esa cadena

### Requirement: Confirmación fuerte para borrar
El borrado MUST exigir que el socio haya ingresado de nuevo, con su método (email y contraseña, Google o Apple), dentro de los últimos 10 minutos, y que escriba "BORRAR". El servidor MUST verificar las dos cosas; no alcanza con que lo haga la app.

#### Scenario: Ingreso viejo
- **GIVEN** un socio que ingresó hace dos días
- **WHEN** intenta borrar la cuenta
- **THEN** la app le pide que vuelva a ingresar antes de continuar

#### Scenario: Llamada directa sin confirmación
- **WHEN** alguien llama al borrado con una sesión válida pero sin "BORRAR" o con un ingreso de hace más de 10 minutos
- **THEN** el servidor lo rechaza y no borra nada

### Requirement: Personal de la cadena
El borrado MUST rechazarse si el titular tiene en esa cadena un rol distinto de socio (admin, Jefe de Administradores o entrenador) o es superadmin. La app SHALL explicarle que primero tienen que quitarle ese rol.

#### Scenario: Entrenadora
- **GIVEN** una socia que también es entrenadora en "Cadena Norte"
- **WHEN** intenta borrar su cuenta
- **THEN** ve que primero un administrador tiene que quitarle el rol, y no se borra nada

### Requirement: Después del borrado
Después de un borrado exitoso, la app SHALL cerrar la sesión, MUST borrar del teléfono los datos guardados de ese socio (incluidos los entrenamientos sin sincronizar) y SHALL volver a la bienvenida con un mensaje de confirmación.

#### Scenario: Teléfono limpio
- **WHEN** termina el borrado
- **THEN** la app queda en la bienvenida y no quedan entrenamientos ni sesiones de ese socio en el teléfono

### Requirement: Sin conexión
Exportar y borrar SHALL necesitar conexión. Sin conexión, la app MUST avisarlo y no hacer nada.

#### Scenario: Sin internet
- **WHEN** el socio toca "Borrar mi cuenta" sin conexión
- **THEN** ve que hace falta internet y no se borra nada

### Requirement: Notificaciones en la exportación y el borrado
La exportación de los datos del socio en una cadena SHALL incluir sus preferencias de notificaciones, sus dispositivos (plataforma y fechas, sin el token completo) y sus notificaciones. El borrado de la cuenta en una cadena MUST borrar sus dispositivos, preferencias y notificaciones de esa cadena. Los avisos los escribe el gimnasio y MUST quedar; si quien lo escribió borra su cuenta, el aviso MUST quedar sin autor.

#### Scenario: Exportar
- **WHEN** un socio con dos dispositivos exporta sus datos
- **THEN** el archivo trae sus preferencias, sus dos dispositivos sin el token completo y sus notificaciones

#### Scenario: Borrar la cuenta
- **WHEN** un socio borra su cuenta en "Cadena Norte"
- **THEN** no queda ningún dispositivo, preferencia ni notificación suya en esa cadena, y sus datos de "Cadena Sur" siguen

#### Scenario: Borra su cuenta quien mandó un aviso
- **WHEN** una administradora que mandó un aviso borra su cuenta
- **THEN** el aviso sigue en el historial, sin autor

### Requirement: Autorización del tutor en la exportación y el borrado
La exportación SHALL incluir la autorización del tutor del socio en esa cadena (fecha, vía, nombre y vínculo del tutor, fecha de revocación). El borrado de la cuenta en la cadena MUST eliminar los pedidos y las autorizaciones, incluidos los datos del tutor.

#### Scenario: Borrado
- **WHEN** un menor autorizado borra su cuenta en la cadena
- **THEN** no queda el nombre ni el email de su tutor

### Requirement: Enlaces compartidos entre los datos del titular
La exportación de datos SHALL incluir los enlaces creados (alcance, fechas y aperturas, nunca el token ni su hash), y el borrado de la cuenta SHALL eliminarlos.

#### Scenario: Borrar la cuenta
- **GIVEN** un socio con un enlace vigente
- **WHEN** borra su cuenta
- **THEN** el enlace deja de funcionar y no quedan registros suyos

### Requirement: Medidas y fotos de progreso en la exportación
La exportación de los datos del socio en una cadena SHALL incluir sus mediciones (con los valores de las zonas, su nombre y su unidad), sus zonas, incluidas las archivadas, y sus fotos de progreso con fecha, pose y un enlace firmado que vence a los 10 minutos, aunque el consentimiento de medidas corporales esté retirado.

#### Scenario: Exportar con fotos
- **GIVEN** una socia con 4 mediciones, la zona «Subescapular» y 6 fotos de progreso
- **WHEN** exporta sus datos
- **THEN** el archivo trae las 4 mediciones con el valor de «Subescapular» en mm y las 6 fotos con su enlace

### Requirement: Medidas y fotos de progreso en el borrado
El borrado de la cuenta en una cadena MUST eliminar las mediciones, zonas y fotos de progreso de esa cadena, con los archivos del bucket `fotos-progreso`, y MUST NOT tocar los de otras cadenas.

#### Scenario: Borrar en una sola cadena
- **GIVEN** una persona socia de «Cadena Norte» y «Cadena Sur» con fotos de progreso en las dos
- **WHEN** borra su cuenta en «Cadena Norte»
- **THEN** se eliminan sus mediciones y fotos de «Cadena Norte», con los archivos, y las de «Cadena Sur» siguen

### Requirement: Invitaciones y accesos de profesionales en la exportación y el borrado
La exportación del titular SHALL incluir sus invitaciones y accesos de profesionales (email invitado, secciones, fechas, estado, aperturas) sin tokens ni hashes. El borrado de cuenta MUST eliminar esas filas. Si quien borra su cuenta es un profesional, MUST eliminarse su identidad y sus accesos, y las metas que cargó MUST conservarse con origen «profesional» sin dato personal suyo.

#### Scenario: Exportar
- **GIVEN** un socio con un acceso vigente
- **WHEN** exporta sus datos
- **THEN** el archivo lista a quién invitó y qué compartió, sin tokens

#### Scenario: Un profesional borra su cuenta
- **GIVEN** un profesional que cargó metas de un socio
- **WHEN** borra su cuenta
- **THEN** el socio conserva sus metas y pierde la referencia a la persona

### Requirement: Lo social en la exportación
La exportación de datos de la cadena SHALL incluir el alias social, las publicaciones propias, los alias que el socio sigue y los que bloqueó, y la cantidad de seguidores. MUST NOT incluir quiénes lo siguen ni nada de otros socios más allá de esos alias.

#### Scenario: Exportar con Social activo
- **GIVEN** un socio con alias, 2 publicaciones, 3 seguidos, 1 bloqueado y 4 seguidores
- **WHEN** exporta sus datos
- **THEN** el archivo tiene el alias, las 2 publicaciones, los 3 alias seguidos, el bloqueado y «4 seguidores» sin sus alias

### Requirement: Lo social en el borrado
Borrar la cuenta en una cadena SHALL borrar el perfil social de esa cadena, las publicaciones, los seguimientos en los dos sentidos y los bloqueos hechos o recibidos.

#### Scenario: Borrar la cuenta
- **WHEN** un socio con perfil social borra su cuenta en la cadena
- **THEN** no queda ninguna fila social suya en esa cadena y desaparece de las listas de los demás

### Requirement: Dieta y vínculo en la exportación y el borrado
La exportación del socio SHALL incluir sus vínculos con nutricionistas (nombre, fechas) y las dietas que se le publicaron. Borrar la cuenta MUST eliminar vínculos, dietas, borradores y sus avisos. La exportación del gimnasio por baja de la cadena MUST NO incluirlos.

#### Scenario: Exportación
- **WHEN** un socio con dieta exporta sus datos
- **THEN** el archivo incluye la dieta publicada y quién la armó, sin el borrador

#### Scenario: Borrado
- **WHEN** un socio con dieta borra su cuenta
- **THEN** no queda ninguna fila de su dieta ni de su vínculo

### Requirement: Nutricionista que borra su cuenta
Una persona con rol de nutricionista MUST NO poder borrar su cuenta mientras tenga ese rol, igual que el resto del personal. Después de borrarla, las dietas que publicó SHALL seguir visibles para sus socios sin el nombre de quien las armó.

#### Scenario: Con el rol activo
- **WHEN** una nutricionista activa intenta borrar su cuenta
- **THEN** se rechaza y se le explica que primero le quiten el rol
