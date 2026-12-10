## ADDED Requirements

### Requirement: Revocación y reenvío desde el panel
El Jefe de Administradores y los administradores de sede SHALL poder revocar las invitaciones vigentes que pueden ver, y reenviar el mail de las que están atadas a un email. Una invitación revocada MUST dejar de poder canjearse en ese momento.

#### Scenario: Admin revoca una invitación de su sede
- **WHEN** la admin de Centro revoca una invitación de Centro
- **THEN** su canje se rechaza con `INVITACION_INEXISTENTE`

#### Scenario: Invitación de otra sede
- **WHEN** la admin de Centro intenta revocar una invitación de Norte
- **THEN** la operación se rechaza con `SIN_PERMISO`

### Requirement: Código de mostrador desde el panel
El Jefe de Administradores y los administradores de sede SHALL poder abrir también desde el panel el código de mostrador temporal de una sede de su alcance, con las mismas reglas que en la app (usos ilimitados, 15 minutos, se cierra a mano). El panel SHALL mostrar el código en texto grande y su QR, renovarlo mientras la pantalla esté abierta y permitir cerrarlo. No SHALL existir un código de usos ilimitados permanente para una sede.

#### Scenario: Abrir y cerrar desde el panel
- **WHEN** la admin de Centro abre el código de mostrador desde el panel, una persona lo canjea y la admin lo cierra
- **THEN** la persona queda como socia de Centro y un canje posterior se rechaza con `INVITACION_INEXISTENTE`

#### Scenario: Pantalla abierta
- **GIVEN** el código de mostrador abierto en el panel durante 20 minutos
- **WHEN** alguien lo canjea al minuto 18
- **THEN** el canje funciona, porque el panel lo renovó

#### Scenario: Sede fuera de su alcance
- **WHEN** la admin de Centro intenta abrir el código de mostrador de Norte
- **THEN** la operación se rechaza con `SIN_PERMISO`
