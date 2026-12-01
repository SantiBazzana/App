# canje-de-invitaciones Specification

## Purpose
Define cómo una persona se suma a una cadena canjeando una invitación (código, QR o email) en la app de ese gimnasio, con validaciones, idempotencia, concurrencia segura y límite de intentos.

## Requirements

### Requirement: Canje de un código válido
Con sesión iniciada, la persona SHALL poder canjear el código de una invitación vigente de la cadena de la app. El sistema MUST crear su membresía con el rol de la invitación, sumar la sede de la invitación si la tiene y descontar un uso, todo en una sola operación.

#### Scenario: Socio nuevo con código de sede
- **GIVEN** una persona registrada sin membresías y una invitación de socio de "Cadena Norte" para la sede Centro, con usos disponibles
- **WHEN** canjea el código en la app de "Cadena Norte"
- **THEN** queda como socia de "Cadena Norte" con la sede Centro y la invitación tiene un uso más

#### Scenario: Pasa a las pestañas
- **GIVEN** una persona en "Todavía no sos parte de Cadena Norte"
- **WHEN** canjea un código válido
- **THEN** la app muestra las pestañas con la marca de "Cadena Norte"

### Requirement: Códigos rechazados con motivo claro
El sistema MUST rechazar un código inexistente, revocado, vencido, agotado o de otra cadena, sin crear membresías ni descontar usos, y SHALL indicar el motivo con un código estable: `INVITACION_INEXISTENTE` (inexistente, revocada o de otra cadena), `INVITACION_VENCIDA` o `INVITACION_AGOTADA`.

#### Scenario: Código vencido
- **WHEN** alguien canjea una invitación vencida
- **THEN** la app muestra "Este código venció. Pedile uno nuevo a tu gimnasio." y no se crea ninguna membresía

#### Scenario: Código agotado
- **WHEN** alguien canjea una invitación que ya usó todos sus usos
- **THEN** la app muestra que el código ya no tiene lugares disponibles

#### Scenario: Código de otro gimnasio
- **GIVEN** una invitación de "Cadena Sur"
- **WHEN** alguien la canjea en la app de "Cadena Norte"
- **THEN** la app muestra "No encontramos ese código. Revisalo e intentá de nuevo." y no se crea ninguna membresía

#### Scenario: Código inexistente
- **WHEN** alguien escribe un código que no existe
- **THEN** la app muestra "No encontramos ese código. Revisalo e intentá de nuevo."

### Requirement: Canje idempotente
Si la persona ya es miembro activo de la cadena con el rol de la invitación, el canje SHALL responder que ya es parte, sin crear otra membresía ni descontar usos. Si tenía esa membresía dada de baja, el canje MUST reactivarla.

#### Scenario: Mismo usuario dos veces
- **GIVEN** un socio que ya canjeó un código de "Cadena Norte"
- **WHEN** vuelve a canjear el mismo código
- **THEN** sigue con una sola membresía y la invitación no descuenta otro uso

#### Scenario: Socio dado de baja que vuelve
- **GIVEN** un socio de "Cadena Norte" con la membresía dada de baja
- **WHEN** canjea una invitación vigente de "Cadena Norte"
- **THEN** su membresía vuelve a estar activa

### Requirement: Último uso disputado
Cuando dos personas canjean al mismo tiempo el último uso disponible de una invitación, el sistema MUST aceptar solo uno de los canjes y rechazar el otro como agotado.

#### Scenario: Carrera por el último uso
- **GIVEN** una invitación con un solo uso disponible
- **WHEN** dos personas la canjean al mismo tiempo
- **THEN** una queda como socia y la otra recibe `INVITACION_AGOTADA`

### Requirement: Invitación atada a un email
Una invitación con email SHALL poder canjearla solo una cuenta cuyo email coincida y esté verificado. Para cualquier otra cuenta, MUST rechazarse como inexistente, sin revelar a qué email pertenece.

#### Scenario: Otra cuenta usa el código
- **GIVEN** una invitación individual para "socia.prueba@ejemplo.test"
- **WHEN** la canjea una cuenta con otro email
- **THEN** se rechaza con `INVITACION_INEXISTENTE`

### Requirement: Canje automático por email
Al entrar a la app de su gimnasio sin membresía, si la persona tiene invitaciones individuales vigentes de esa cadena para su email verificado, el sistema SHALL canjearlas sin que tenga que escribir el código.

#### Scenario: Registro con el email invitado
- **GIVEN** una invitación individual de "Cadena Norte" para "socia.prueba@ejemplo.test"
- **WHEN** esa persona se registra con ese email, lo verifica e ingresa a la app de "Cadena Norte"
- **THEN** queda como socia y ve las pestañas, sin escribir ningún código

### Requirement: Código antes de tener cuenta
Si alguien escribe o escanea un código sin sesión iniciada, la app SHALL guardarlo, pedirle que se registre o ingrese, y canjearlo apenas inicie sesión.

#### Scenario: Código desde la bienvenida
- **GIVEN** una persona sin cuenta en la bienvenida de "Cadena Norte"
- **WHEN** escribe un código válido, se registra y verifica su email
- **THEN** queda como socia de "Cadena Norte" sin volver a escribir el código

### Requirement: Escaneo del QR
La pantalla para ingresar el código SHALL mostrar un botón con el ícono de QR, junto al campo, que abre la cámara para escanear. La app MUST aceptar tanto el código solo como el enlace `/invitacion/<código>`. Si la persona no da permiso de cámara, MUST poder escribir el código a mano.

#### Scenario: Botón de escanear
- **WHEN** un socio abre la pantalla para ingresar el código
- **THEN** ve el campo del código y, al lado, el botón con el ícono de QR para escanear

#### Scenario: QR con enlace
- **WHEN** alguien escanea un QR que contiene "https://panel.ejemplo.test/invitacion/CNTRA226"
- **THEN** la app toma el código CNTRA226 y lo canjea

#### Scenario: Sin permiso de cámara
- **WHEN** alguien no permite usar la cámara
- **THEN** la app le explica que puede escribir el código y le muestra el campo

### Requirement: Límite de intentos fallidos
El sistema SHALL limitar los canjes fallidos por usuario (10 en 15 minutos). Al superarlo, MUST rechazar los siguientes intentos con `DEMASIADOS_INTENTOS` aunque el código sea válido, hasta que pase el período.

#### Scenario: Probar códigos al azar
- **GIVEN** una persona que ya falló 10 canjes en los últimos 15 minutos
- **WHEN** intenta otro canje
- **THEN** se rechaza con `DEMASIADOS_INTENTOS` y la app le pide que espere unos minutos

### Requirement: Cadena suspendida
El sistema MUST rechazar el canje en una cadena suspendida o de baja con `CADENA_SUSPENDIDA`.

#### Scenario: Gimnasio suspendido
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** alguien canjea un código vigente de "Cadena Norte"
- **THEN** se rechaza con `CADENA_SUSPENDIDA` y no se crea ninguna membresía
