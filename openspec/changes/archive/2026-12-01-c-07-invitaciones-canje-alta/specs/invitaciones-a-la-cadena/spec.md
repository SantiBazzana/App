## MODIFIED Requirements

### Requirement: Invitación individual atada a un email
El sistema SHALL permitir crear una invitación de un solo uso asociada a un email, para la carga inicial de socios (RN-AU-06). Su código MUST ser único y distinto del de cualquier otra invitación. Solo SHALL canjearla una cuenta cuyo email coincida y esté verificado (spec `canje-de-invitaciones`).

#### Scenario: Invitación por persona
- **WHEN** el Jefe de Administradores crea una invitación de socio para "socia.prueba@ejemplo.test" con un uso
- **THEN** la invitación queda creada con ese email, un uso máximo y un código propio

#### Scenario: Varias personas, códigos distintos
- **WHEN** se crean invitaciones individuales para tres emails distintos
- **THEN** se generan tres códigos distintos entre sí

#### Scenario: Canje por la cuenta correcta
- **GIVEN** una invitación individual para "socia.prueba@ejemplo.test"
- **WHEN** la canjea la cuenta verificada "socia.prueba@ejemplo.test"
- **THEN** queda como socia de la cadena

## ADDED Requirements

### Requirement: Código de mostrador temporal
Desde la app del gimnasio, el Jefe de Administradores y los administradores de sede SHALL poder generar un código de invitación de socio con usos ilimitados para una sede de su alcance, que se muestra como código y QR mientras la ventana está abierta. Al cerrarla, el código MUST dejar de funcionar en ese momento. Si la app se cierra sin cerrar la ventana, MUST vencer solo a los 15 minutos de la última renovación. Los entrenadores y socios no ven esta opción.

#### Scenario: Generar el código
- **GIVEN** la administradora de la sede Centro con la app abierta
- **WHEN** toca "Generar código de invitación"
- **THEN** ve un código y su QR de socio para la sede Centro, sin límite de usos

#### Scenario: Varias personas a la vez
- **GIVEN** un código de mostrador abierto
- **WHEN** tres personas lo escanean y lo canjean
- **THEN** las tres quedan como socias de la sede Centro

#### Scenario: Cerrar la ventana
- **GIVEN** un código de mostrador abierto
- **WHEN** la administradora cierra la ventana y después alguien canjea ese código
- **THEN** el canje se rechaza con `INVITACION_INEXISTENTE`

#### Scenario: App cerrada de golpe
- **GIVEN** un código de mostrador cuya ventana no se cerró (por ejemplo, se cerró la app)
- **WHEN** pasan 15 minutos sin renovarse
- **THEN** el código vence y su canje se rechaza con `INVITACION_VENCIDA`

#### Scenario: Admin con varias sedes
- **GIVEN** el Jefe de Administradores de "Cadena Norte"
- **WHEN** toca "Generar código de invitación"
- **THEN** primero elige la sede (Centro o Norte) y después ve el código

#### Scenario: Entrenador
- **WHEN** un entrenador abre su Perfil
- **THEN** no ve "Generar código de invitación"

### Requirement: Landing pública de la invitación
El panel web SHALL tener una página pública `/invitacion/<código>` que explique cómo sumarse al gimnasio con la app y muestre el código para copiarlo. La página MUST NO revelar si el código existe, está vencido ni de qué cadena es.

#### Scenario: Enlace de invitación
- **WHEN** alguien abre `/invitacion/CNTRA226` sin sesión
- **THEN** ve los pasos para descargar la app de su gimnasio, crear su cuenta y escribir el código CNTRA226

#### Scenario: Código inexistente en la landing
- **WHEN** alguien abre `/invitacion/NOEXISTE`
- **THEN** ve la misma página, sin indicación de si el código es válido
