# acceso-a-la-cuenta Specification

## Purpose
Define cómo una persona crea su cuenta, verifica su email, inicia sesión con email, Google o Apple, recupera su contraseña y mantiene o pierde su sesión, en la app de cada gimnasio y en el panel web, sin revelar qué emails están registrados.

## Requirements

### Requirement: Registro con email y contraseña
La app SHALL permitir registrarse con nombre, apellido, fecha de nacimiento, sexo, email y contraseña. La contraseña MUST tener 8 o más caracteres, con al menos una letra y un número. El registro MUST rechazar fechas de nacimiento futuras o anteriores a 1900.

#### Scenario: Registro válido
- **WHEN** una persona completa el registro con datos válidos
- **THEN** su cuenta queda creada sin verificar y la app le pide el código que llegó a su email

#### Scenario: Contraseña débil
- **WHEN** una persona intenta registrarse con la contraseña "abcdefgh"
- **THEN** la app le indica que la contraseña necesita al menos una letra y un número, y no crea la cuenta

#### Scenario: Fecha de nacimiento inválida
- **WHEN** una persona carga una fecha de nacimiento futura
- **THEN** la app le indica que la fecha no es válida y no crea la cuenta

### Requirement: Verificación del email con un código
Después del registro, el sistema SHALL enviar un código de 6 dígitos al email. La cuenta MUST quedar sin acceso hasta que la persona escriba el código correcto en la app. La app SHALL permitir pedir un código nuevo, con un límite de frecuencia.

#### Scenario: Código correcto
- **GIVEN** una persona recién registrada
- **WHEN** escribe el código de 6 dígitos que recibió
- **THEN** su email queda verificado y la sesión se inicia

#### Scenario: Código incorrecto
- **WHEN** escribe un código equivocado o vencido
- **THEN** la app le indica que el código no es válido y le ofrece pedir otro

#### Scenario: Ingreso sin verificar
- **GIVEN** una cuenta registrada que todavía no verificó su email
- **WHEN** intenta iniciar sesión con email y contraseña
- **THEN** la app le pide el código de verificación en lugar de dejarla entrar

### Requirement: Inicio de sesión con email y contraseña
La app y el panel web SHALL permitir iniciar sesión con email y contraseña. Ante datos incorrectos, MUST mostrar el mismo mensaje sin importar si el email existe.

#### Scenario: Datos correctos
- **GIVEN** un socio de "Cadena Norte" con el email verificado
- **WHEN** inicia sesión en la app de "Cadena Norte"
- **THEN** entra a las pestañas de la app

#### Scenario: Contraseña incorrecta y email inexistente
- **WHEN** alguien intenta entrar con una contraseña incorrecta, y después con un email que no está registrado
- **THEN** en los dos casos ve el mismo mensaje: "El email o la contraseña no son correctos"

### Requirement: Inicio de sesión con Google y Apple
La app SHALL ofrecer "Continuar con Google" y "Continuar con Apple" usando el inicio de sesión nativo del teléfono. En iOS, si se ofrece Google, MUST ofrecerse también Apple. Si es la primera vez, la cuenta se crea con el nombre que entregue el proveedor.

#### Scenario: Primer ingreso con Apple
- **GIVEN** una persona sin cuenta
- **WHEN** elige "Continuar con Apple" y lo autoriza
- **THEN** su cuenta queda creada con el nombre que entregó Apple y la sesión se inicia

#### Scenario: Ingreso cancelado
- **WHEN** una persona cancela la ventana de Google o de Apple
- **THEN** vuelve a la pantalla de ingreso sin ningún mensaje de error

#### Scenario: Botones en iOS
- **WHEN** alguien abre la pantalla de ingreso en un iPhone
- **THEN** ve "Continuar con Apple" y "Continuar con Google"

### Requirement: Recuperación de la contraseña
La app y el panel web SHALL permitir recuperar la contraseña con un código de 6 dígitos enviado al email y una contraseña nueva que cumpla la política. La pantalla MUST mostrar el mismo mensaje exista o no el email.

#### Scenario: Recuperación completa
- **GIVEN** un socio que olvidó su contraseña
- **WHEN** pide recuperar, escribe el código que recibió y una contraseña nueva válida
- **THEN** la contraseña queda cambiada y la sesión se inicia

#### Scenario: Email no registrado
- **WHEN** alguien pide recuperar la contraseña de un email que no está registrado
- **THEN** ve el mismo mensaje que con un email registrado ("Si el email está registrado, te mandamos un código") y no se envía ningún mail

### Requirement: Sesión que se renueva y vence
La sesión SHALL renovarse sola mientras la app esté en uso. Si la renovación falla porque la sesión venció o fue revocada, la app MUST volver a la bienvenida sin mostrar datos del socio.

#### Scenario: Sesión revocada
- **GIVEN** un socio con la app abierta
- **WHEN** su sesión se revoca desde el servidor y la app intenta renovarla
- **THEN** la app vuelve a la bienvenida

### Requirement: Límite de intentos
El sistema SHALL limitar los intentos de inicio de sesión, de verificación de códigos y de envío de mails por email y por dirección de origen. Al superarlo, la app MUST indicar que espere antes de reintentar, sin revelar si el email existe.

#### Scenario: Demasiados intentos
- **WHEN** alguien supera el límite de intentos de inicio de sesión
- **THEN** la app le indica "Demasiados intentos. Esperá unos minutos y probá de nuevo."

### Requirement: Rutas protegidas del panel web
El panel web SHALL exigir sesión en todas sus rutas salvo las públicas (`/login`, `/recuperar-clave`, `/invitacion/[codigo]`, `/compartido/[token]`, `/privacidad`, `/terminos`). Sin sesión, MUST redirigir a `/login` y, después de iniciar sesión, volver a la ruta pedida.

#### Scenario: Ruta protegida sin sesión
- **WHEN** alguien sin sesión abre `/panel`
- **THEN** es redirigido a `/login` y, al iniciar sesión, vuelve a `/panel`

### Requirement: Primera contraseña desde el mail de alta
Cuando la persona llega a `/recuperar-clave` desde el mail de alta, el panel SHALL presentar el recorrido como creación de la contraseña. Los textos MUST depender solo del link y no de si el email tiene cuenta. El mail del código MUST servir tanto para crear como para cambiar la contraseña.

#### Scenario: Llega desde el mail de alta
- **GIVEN** una persona sumada al equipo sin contraseña
- **WHEN** abre el link del mail de alta
- **THEN** ve «Creá tu contraseña»

#### Scenario: Olvidó su contraseña
- **WHEN** alguien entra con «Olvidé mi contraseña»
- **THEN** ve «Recuperá tu contraseña»
