# alta-masiva-de-socios Specification

## Purpose

Invitar en bloque a los socios que una cadena ya tiene, a partir de un listado (nombre, email, sede), con una invitación individual por persona, un mail con la marca de la cadena y el seguimiento de quién se sumó (RN-AU-06, RN-AU-08).

## Requirements

### Requirement: Validación del listado antes de confirmar
El sistema SHALL leer un CSV con las columnas nombre, email y sede (separado por coma o punto y coma, hasta 1 MB y 5000 filas) y mostrar un reporte por fila antes de crear nada. Los errores de fila son: nombre vacío, email inválido, email repetido en el archivo, sede vacía, sede inexistente o cerrada. También MUST marcar a quien ya es socio activo o ya tiene una invitación vigente sin canjear en la cadena.

#### Scenario: Listado válido
- **WHEN** la superadministradora sube un CSV de 3 filas válidas para "Cadena Norte"
- **THEN** ve las 3 filas listas para invitar y todavía no se creó ninguna invitación

#### Scenario: Filas con error
- **WHEN** el CSV trae una fila sin email, una con la sede "Sur" que no existe en la cadena y dos filas con el mismo email
- **THEN** el reporte muestra cada error con su número de línea y esas filas no se invitarán

#### Scenario: Ya es socio
- **GIVEN** "socio.centro@ejemplo.test" es socio activo de "Cadena Norte"
- **WHEN** aparece en el CSV
- **THEN** el reporte lo marca como "ya es socio" y no se lo invitará

#### Scenario: Separador punto y coma
- **WHEN** el CSV exportado desde una planilla usa punto y coma y tiene BOM
- **THEN** se lee igual que uno separado por comas

#### Scenario: Archivo demasiado grande
- **WHEN** el CSV supera las 5000 filas
- **THEN** se rechaza entero con un mensaje que indica el límite

### Requirement: Lote de invitaciones individuales
Al confirmar, el sistema SHALL volver a validar el listado del lado del servidor. Después SHALL crear, en una sola operación, un lote con una invitación de socio de un solo uso por cada fila válida, atada a su email y a su sede, con vencimiento a 30 días. MUST NO crear invitaciones para las filas con error ni para quienes ya son socios o ya están invitados.

#### Scenario: Confirmar el lote
- **GIVEN** un reporte con 3 filas válidas y 1 con error
- **WHEN** la superadministradora confirma
- **THEN** se crea un lote con 3 invitaciones individuales, cada una con su código, su email y su sede

#### Scenario: Cambio entre revisar y confirmar
- **GIVEN** una persona del listado se sumó como socia entre la revisión y la confirmación
- **WHEN** se confirma el lote
- **THEN** no se le crea invitación y el resultado lo informa

#### Scenario: Canje de una invitación del lote
- **GIVEN** una invitación del lote para "nueva.socia@ejemplo.test" en la sede Centro
- **WHEN** esa persona se registra con ese email verificado en la app de la cadena
- **THEN** queda como socia de la sede Centro sin escribir el código

### Requirement: Mail de invitación a cada persona
Por cada invitación del lote, el sistema SHALL mandar un mail con la marca de la cadena, el nombre de la persona, su código y el enlace a `/invitacion/<código>`. Para cada invitación MUST registrar si el mail salió y, si falló, el motivo. Si el envío se interrumpe, las invitaciones restantes MUST quedar como "sin enviar".

#### Scenario: Mails enviados
- **WHEN** se confirma un lote de 3 invitaciones
- **THEN** cada persona recibe un mail con el nombre de la app de su cadena, su nombre y su código

#### Scenario: Falla de envío
- **GIVEN** el proveedor de mails rechaza un destinatario
- **WHEN** se envía el lote
- **THEN** esa invitación queda con error de envío y el resto se envía igual

### Requirement: Avance del lote
El sistema SHALL mostrar, por lote, cuántas personas se sumaron y cuántas están pendientes, sin enviar, con error de envío o vencidas. También SHALL mostrar la lista de personas con su estado, filtrable por estado.

#### Scenario: Ver el avance
- **GIVEN** un lote de 3 invitaciones donde una persona ya se registró
- **WHEN** la superadministradora abre el lote
- **THEN** ve 1 sumada y 2 pendientes

### Requirement: Reenvío de invitaciones
El sistema SHALL permitir reenviar el mail de una invitación del lote, o de todas las pendientes, con el mismo código. Al reenviar una invitación vencida, MUST renovar su vencimiento por 30 días. MUST NO reenviar una invitación ya canjeada ni una cuyo último mail salió hace menos de 10 minutos.

#### Scenario: Reenviar a una pendiente
- **WHEN** la superadministradora reenvía la invitación de una persona pendiente
- **THEN** la persona recibe de nuevo el mail con el mismo código

#### Scenario: Reenviar una vencida
- **GIVEN** una invitación del lote vencida y sin canjear
- **WHEN** se reenvía
- **THEN** su vencimiento pasa a 30 días desde ahora y el mail sale

#### Scenario: Reenvío demasiado seguido
- **GIVEN** una invitación cuyo mail salió hace 2 minutos
- **WHEN** se intenta reenviar
- **THEN** no se manda otro mail y se informa que hay que esperar

#### Scenario: Ya sumada
- **WHEN** se reenvían "todas las pendientes" de un lote
- **THEN** no se manda mail a quienes ya se sumaron

### Requirement: Datos del listado solo para invitar
Los nombres y emails del listado SHALL usarse solo para crear y mandar las invitaciones (RN-AU-08). MUST ser visibles solo para quien puede ver las invitaciones de esa cadena, y MUST NO copiarse al registro de acciones.

#### Scenario: Otra cadena
- **WHEN** el Jefe de Administradores de "Cadena Sur" consulta las invitaciones
- **THEN** no ve ninguna invitación ni ningún nombre del lote de "Cadena Norte"

#### Scenario: Registro sin datos personales
- **WHEN** se confirma un lote
- **THEN** el registro de acciones guarda la cadena y las cantidades, pero ningún nombre ni email

### Requirement: Alta masiva desde el panel del gimnasio
El Jefe de Administradores SHALL poder usar el alta masiva (validación, lote, mails, avance y reenvío) para cualquier sede activa de su cadena, y cada administrador de sede solo para sus sedes, con las mismas reglas que el superadministrador. Para un administrador de sede, una fila con una sede fuera de su alcance MUST marcarse como error de fila y no invitarse.

#### Scenario: Admin de sede con una fila de otra sede
- **GIVEN** la admin de Centro sube un CSV con 2 filas de Centro y 1 de Norte
- **WHEN** revisa el listado
- **THEN** las 2 de Centro quedan listas y la de Norte figura como "sede fuera de tu alcance"

#### Scenario: Entrenador
- **WHEN** un entrenador intenta revisar o confirmar un alta masiva
- **THEN** la operación se rechaza con `SIN_PERMISO`

### Requirement: Lotes visibles en el panel
El Jefe de Administradores SHALL ver todos los lotes de su cadena. El administrador de sede SHALL ver los lotes que creó y, dentro de cada lote, solo las personas de sus sedes.

#### Scenario: Jefe ve el avance
- **GIVEN** un lote creado por la admin de Centro
- **WHEN** el Jefe de la cadena abre Altas masivas
- **THEN** ve ese lote con cuántas personas se sumaron

#### Scenario: Admin de otra sede
- **GIVEN** un lote del jefe con personas de Centro y de Norte
- **WHEN** la admin de Centro abre Invitaciones
- **THEN** ve las invitaciones de Centro y no las de Norte
