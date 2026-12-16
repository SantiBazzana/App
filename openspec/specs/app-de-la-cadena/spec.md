# app-de-la-cadena Specification

## Purpose
Define que cada app publicada representa a una sola cadena cliente: muestra su marca, solo deja entrar a personas de esa cadena y respeta el estado del servicio que la cadena tiene contratado.

## Requirements

### Requirement: Una app por cadena
Cada build de la app SHALL estar configurado para una sola cadena, con su nombre de app, ícono, pantalla de inicio y color. La app MUST mostrar solo datos de esa cadena y nunca ofrecer cambiar a otra.

#### Scenario: App de una cadena
- **GIVEN** la app de "Cadena Norte"
- **WHEN** una socia de "Cadena Norte" y "Cadena Sur" inicia sesión
- **THEN** ve solo lo de "Cadena Norte" y no tiene ninguna opción para cambiar de gimnasio

#### Scenario: Misma persona en dos apps
- **GIVEN** una socia de "Cadena Norte" y "Cadena Sur" que tiene instaladas las dos apps
- **WHEN** inicia sesión con el mismo email en cada una
- **THEN** cada app muestra solo los datos de su cadena

### Requirement: Marca de la cadena desde la bienvenida
La app SHALL mostrar el nombre y el color de su cadena desde la bienvenida, antes de iniciar sesión. Si la cadena cambia su color (desde la plataforma o desde el panel), la app MUST usar el color nuevo después de iniciar sesión o al volver a primer plano, sin publicar otra versión ni cerrar sesión.

#### Scenario: Bienvenida con la marca
- **WHEN** alguien abre la app de "Cadena Norte" sin sesión
- **THEN** ve el nombre de la app de "Cadena Norte" y su color de acento

#### Scenario: Color actualizado
- **GIVEN** "Cadena Norte" cambió su color de acento en la plataforma
- **WHEN** un socio inicia sesión en la app
- **THEN** la app usa el color nuevo

#### Scenario: Color cambiado con la app abierta
- **GIVEN** un socio con la sesión iniciada y la app en segundo plano
- **WHEN** el Jefe de "Cadena Norte" cambia el acento desde el panel y el socio vuelve a la app
- **THEN** la app usa el color nuevo sin cerrar sesión

### Requirement: Acceso solo para personas de la cadena
Si una persona inicia sesión y no tiene una membresía activa en la cadena de la app, la app SHALL mostrar que todavía no es parte de ese gimnasio, sin pestañas ni datos, y MUST permitirle cerrar sesión y canjear un código de invitación.

#### Scenario: Persona de otra cadena
- **GIVEN** un socio solo de "Cadena Sur"
- **WHEN** inicia sesión en la app de "Cadena Norte"
- **THEN** ve "Todavía no sos parte de Cadena Norte", la opción de canjear un código y la de cerrar sesión, sin pestañas

#### Scenario: Membresía dada de baja
- **GIVEN** un socio al que "Cadena Norte" le dio de baja la membresía
- **WHEN** abre la app de "Cadena Norte"
- **THEN** ve que no es parte del gimnasio y no ve sus datos

### Requirement: Servicio dado de baja
Si la cadena de la app está de baja y todavía no se borró, la app SHALL dejar iniciar sesión y ver los datos en solo lectura, con un aviso permanente que diga la fecha en que termina el servicio y un acceso a «Exportar mis datos». Si la cadena ya se borró, la app SHALL mostrar, con o sin sesión, que el servicio finalizó y que consulte con su gimnasio, y MUST NOT mostrar pestañas ni permitir iniciar sesión.

#### Scenario: Cadena de baja
- **GIVEN** "Cadena Norte" de baja, con el servicio terminando el 15 de enero
- **WHEN** un socio abre la app e inicia sesión
- **THEN** ve sus datos sin poder cambiarlos, el aviso «Cadena Norte deja de usar la app el 15 de enero» y el botón para exportar sus datos

#### Scenario: Cadena borrada
- **GIVEN** "Cadena Norte" borrada
- **WHEN** alguien abre la app de "Cadena Norte"
- **THEN** ve que el servicio finalizó y no puede ingresar

### Requirement: Servicio suspendido
Si la cadena de la app está suspendida, la app SHALL mostrar un aviso permanente de que el servicio está suspendido y dejar ver los datos sin modificarlos.

#### Scenario: Cadena suspendida
- **GIVEN** "Cadena Norte" está suspendida
- **WHEN** un socio abre la app
- **THEN** ve el aviso de servicio suspendido y puede ver sus pestañas y datos
