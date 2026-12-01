# invitaciones-a-la-cadena Specification

## Purpose
Define quién puede generar invitaciones para sumar personas a una cadena (incluido el código de mostrador temporal), con qué rol y sede, quién puede verlas y la página pública de una invitación. El canje está en `canje-de-invitaciones`.

## Requirements

### Requirement: Creación de invitaciones según el rol
El sistema SHALL permitir crear invitaciones (rol, sede opcional, usos y vencimiento) solo dentro del alcance de quien la crea: el Jefe de Administradores para socios, entrenadores y admins de sede de su cadena; el admin de sede para socios y entrenadores de sus sedes; el superadministrador para cualquier rol. MUST rechazar cualquier otra combinación. Los entrenadores no invitan (RN-AU-05).

#### Scenario: Admin de sede invita socios
- **WHEN** el administrador de la sede Centro crea una invitación de socio para la sede Centro con 50 usos y 30 días de vigencia
- **THEN** la invitación queda creada con un código único y legible

#### Scenario: Admin de sede intenta invitar a un administrador
- **WHEN** el administrador de la sede Centro crea una invitación con rol de administrador de sede
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

#### Scenario: Entrenador intenta invitar
- **WHEN** un entrenador intenta crear una invitación de socio
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

#### Scenario: Sede ajena
- **WHEN** el administrador de la sede Centro crea una invitación para la sede Norte
- **THEN** la operación se rechaza con el código `SIN_PERMISO`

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

### Requirement: Visibilidad de invitaciones
Las invitaciones de una cadena SHALL ser visibles solo para quienes pueden crearlas en ese alcance. MUST NO ser visibles para socios, entrenadores ni miembros de otras cadenas.

#### Scenario: Socio consulta invitaciones
- **WHEN** un socio de "Cadena Norte" consulta las invitaciones
- **THEN** no obtiene ninguna fila

#### Scenario: Admin de sede ve las de su sede
- **WHEN** el administrador de la sede Centro consulta las invitaciones
- **THEN** obtiene las de la sede Centro y no las de la sede Norte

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
