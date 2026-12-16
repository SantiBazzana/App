# salud-del-telefono

## Purpose

Define cómo el socio conecta la app con Apple Salud o Health Connect para traer su peso y ver sus pasos, qué se lee, qué se guarda y cómo se corta.

## ADDED Requirements

### Requirement: Conexión opcional y de solo lectura
La app SHALL ofrecer conectarse con Apple Salud en iPhone y con Health Connect en Android, apagado por defecto. MUST pedir permiso de lectura solo para peso y pasos, y MUST NOT escribir datos ni leer otros tipos.

#### Scenario: Conectar en iPhone
- **GIVEN** un socio adulto con iPhone que no conectó nada
- **WHEN** toca «Conectar» y acepta el consentimiento
- **THEN** el sistema le pide permiso de lectura para peso y pasos, y para ningún otro dato

#### Scenario: No conectar
- **WHEN** un socio nunca conecta la salud del teléfono
- **THEN** toda la app funciona igual y la app no consulta Apple Salud ni Health Connect

### Requirement: Consentimiento antes del permiso del sistema
La app MUST registrar el consentimiento `salud_telefono` antes de mostrar el permiso del sistema. Sin ese consentimiento vigente, MUST NOT leer ningún dato aunque el permiso del sistema esté dado.

#### Scenario: Permiso dado y consentimiento retirado
- **GIVEN** un socio que dio el permiso del sistema y después retiró el consentimiento
- **WHEN** vuelve a abrir la app
- **THEN** la app no lee el peso ni los pasos

### Requirement: Conexión por teléfono
La conexión MUST valer para una persona, una cadena y un teléfono. En otro teléfono, o si en el mismo teléfono entra otra persona, la app SHALL pedir conectar de nuevo antes de leer.

#### Scenario: Teléfono compartido
- **GIVEN** un teléfono conectado por Ana
- **WHEN** Ana cierra sesión y entra Bruno, que tiene el consentimiento vigente por su propio teléfono
- **THEN** la app no lee nada hasta que Bruno toque «Conectar» en ese teléfono

### Requirement: Importar el peso al abrir la app
Con la conexión activa, la app SHALL traer los pesos de los últimos 30 días al conectarse, al volver a primer plano (como mucho una vez cada 15 minutos) y al tocar «Sincronizar ahora». MUST NOT leer en segundo plano.

#### Scenario: Primera conexión
- **GIVEN** una socia con 12 pesos en Apple Salud en los últimos 30 días, en 12 fechas distintas, y sin mediciones
- **WHEN** conecta
- **THEN** quedan 12 mediciones con esos pesos y sus fechas

#### Scenario: Volver enseguida
- **GIVEN** una sincronización hecha hace 5 minutos
- **WHEN** el socio vuelve a la app
- **THEN** no se repite la lectura, pero puede tocar «Sincronizar ahora»

### Requirement: El peso necesita las medidas corporales
Importar el peso MUST exigir además el consentimiento `medidas_corporales` vigente. Sin él, la app SHALL mostrar los pasos, no leer el peso y ofrecer activar las medidas.

#### Scenario: Solo pasos
- **GIVEN** un socio con `salud_telefono` vigente y sin `medidas_corporales`
- **WHEN** abre la pantalla de salud del teléfono
- **THEN** ve que los pasos funcionan y que para traer el peso tiene que activar las medidas corporales

### Requirement: Los pasos no salen del teléfono
La app SHALL mostrar el total de pasos por día que informa el sistema, sin sumar dos veces los de distintas fuentes. Los pasos MUST NOT enviarse al servidor ni guardarse en la base local.

#### Scenario: Ver los pasos
- **GIVEN** un socio conectado con 6.240 pasos hoy según su teléfono
- **WHEN** abre Progreso
- **THEN** ve 6.240 pasos y ninguna solicitud al servidor lleva ese número

### Requirement: Sin datos o sin permiso
Cuando el sistema no devuelve datos, la app SHALL decir que no los encontró y cómo revisar los permisos. En iPhone MUST NOT afirmar que el permiso fue negado, porque el sistema no lo informa.

#### Scenario: iPhone sin datos
- **GIVEN** un socio que negó los pasos en la pantalla de Apple
- **WHEN** abre Progreso
- **THEN** ve «No encontramos pasos» con la indicación de revisar los permisos en la app Salud

#### Scenario: Android con un permiso negado
- **GIVEN** una socia que en Health Connect dio pasos y negó peso
- **WHEN** abre la pantalla de salud del teléfono
- **THEN** ve los pasos activos, el peso sin permiso y un botón que abre los ajustes de Health Connect

### Requirement: Health Connect no disponible
En Android, si Health Connect falta o está desactualizado, la app SHALL decirlo y ofrecer instalarlo o actualizarlo. Donde la salud del teléfono no existe, la app SHALL explicarlo y no ofrecer conectar.

#### Scenario: Falta instalar
- **GIVEN** un Android 12 sin Health Connect
- **WHEN** el socio abre la pantalla de salud del teléfono
- **THEN** ve que necesita Health Connect y un botón que abre su ficha en Google Play

### Requirement: Desconectar
El socio SHALL poder desconectar desde la pantalla de salud del teléfono o desde Privacidad. Al hacerlo, la app MUST dejar de leer en el momento, retirar el consentimiento y conservar los pesos ya importados, y SHALL explicar cómo quitar también el permiso del sistema.

#### Scenario: Desconectar con pesos importados
- **GIVEN** un socio con 20 pesos importados
- **WHEN** desconecta
- **THEN** los 20 pesos siguen en Medidas, la tarjeta de pasos deja de mostrar datos y no se importa nada más

### Requirement: Sin datos de salud en los registros
La app y el servidor MUST NOT incluir pesos, pasos ni identificadores de lecturas en registros técnicos, reportes de errores ni direcciones.

#### Scenario: Falla la importación
- **GIVEN** un error del servidor al importar 10 pesos
- **WHEN** la app reporta el error
- **THEN** el reporte tiene el código del error y la cantidad, sin valores, fechas ni identificadores
