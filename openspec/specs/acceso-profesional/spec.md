# acceso-profesional Specification

## Purpose

TBD - created by archiving change c-33-invitar-profesional-externo. Update Purpose after archive.

## Requirements

### Requirement: Invitación con alcance explícito
El socio SHALL poder invitar a un profesional por email eligiendo las secciones a compartir (comidas, fotos de platos, peso, entrenamientos, medidas corporales, fotos de progreso), desde qué fecha ve el historial, si puede editar metas y la duración del acceso (30, 90 o 180 días). Las fotos de platos MUST requerir comidas. Invitar MUST exigir `compartir_profesional` vigente, membresía de socio activa y cadena activa. Las medidas MUST requerir `medidas_corporales` vigente. Las fotos de progreso MUST requerir ser mayor de 18 años.

#### Scenario: Sin consentimiento
- **GIVEN** una socia sin «compartir con un profesional»
- **WHEN** intenta invitar a un profesional
- **THEN** se rechaza y la app le ofrece activar el consentimiento

#### Scenario: Fotos de platos sin comidas
- **WHEN** el socio elige fotos de platos pero no comidas
- **THEN** se rechaza la invitación

#### Scenario: Menor con fotos de progreso
- **GIVEN** un socio de 16 años con tutor autorizado
- **WHEN** intenta incluir fotos de progreso
- **THEN** se rechaza

### Requirement: Menores
Un socio menor de 18 años SHALL poder invitar solo con la autorización de su tutor vigente. Sin fecha de nacimiento cargada la invitación MUST rechazarse hasta que la cargue.

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 16 años sin autorización del tutor
- **WHEN** intenta invitar
- **THEN** se rechaza

### Requirement: Límite de profesionales
No SHALL haber más de 3 accesos vigentes e invitaciones pendientes, sumados, por socio y cadena. Dos pedidos simultáneos MUST NOT saltearse el tope. No SHALL haber dos accesos vigentes del mismo profesional para el mismo socio en la misma cadena.

#### Scenario: Cuarto profesional
- **GIVEN** un socio con 3 accesos vigentes
- **WHEN** invita a otro
- **THEN** se rechaza hasta que revoque uno

#### Scenario: Mismo profesional dos veces
- **GIVEN** un profesional con acceso vigente
- **WHEN** el socio vuelve a invitar al mismo email
- **THEN** se rechaza y se le ofrece renovar el acceso existente

### Requirement: Invitación de un solo uso
La invitación SHALL llevar un token aleatorio de 32 bytes del que el sistema guarda solo el hash, vencer a los 7 días y poder usarse una sola vez. Solo SHALL poder aceptarla quien demuestre controlar el email invitado. Un token inexistente, vencido, usado, revocado o de otro email MUST responder lo mismo.

#### Scenario: Otro email
- **GIVEN** una invitación para `nutri@ejemplo.test`
- **WHEN** inicia sesión otra persona y abre el link
- **THEN** ve «Esta invitación no está disponible» y no se crea ningún acceso

#### Scenario: Link usado dos veces
- **GIVEN** una invitación ya aceptada
- **WHEN** se abre de nuevo el link
- **THEN** ve el mismo mensaje de no disponible

### Requirement: Alta del profesional sin contraseña
Al invitar a un email nuevo, el sistema SHALL crear una identidad mínima para ese email sin contraseña, y el profesional MUST entrar con un código de 6 dígitos enviado a ese email. Esa identidad MUST crearse solo en el servidor. Aceptar SHALL crear la membresía `profesional` en la cadena del socio, sin sedes, si no existe.

#### Scenario: Primera vez
- **GIVEN** un email que nunca usó la plataforma
- **WHEN** el socio lo invita y el profesional abre el mail, pide el código y lo ingresa
- **THEN** queda con sesión, con membresía `profesional` en esa cadena y acceso al socio

#### Scenario: Profesional que ya es socio de otra cadena
- **GIVEN** un email que ya tiene cuenta como socio
- **WHEN** acepta una invitación de otro socio
- **THEN** se usa la misma cuenta y se suma la membresía `profesional` sin tocar su membresía de socio

### Requirement: Verificación en cada solicitud
Cada lectura o escritura del profesional SHALL verificar de nuevo que el acceso no esté revocado ni vencido, que `compartir_profesional` siga vigente, que el socio tenga membresía activa y la cadena no esté dada de baja, que un socio menor tenga la autorización del tutor vigente, y que el profesional tenga membresía activa en la cadena.

#### Scenario: Acceso vencido
- **GIVEN** un acceso cuyo `vence_en` ya pasó
- **WHEN** el profesional recarga el diario
- **THEN** no ve datos y se le dice que el acceso terminó

#### Scenario: Consentimiento retirado
- **GIVEN** un profesional con acceso vigente
- **WHEN** el socio retira `compartir_profesional`
- **THEN** en la siguiente solicitud el profesional no ve nada y el acceso queda revocado aunque el socio vuelva a otorgar el consentimiento

#### Scenario: Tutor revoca
- **GIVEN** un socio menor con un profesional
- **WHEN** el tutor revoca su autorización
- **THEN** el acceso se corta

### Requirement: Renovar, cambiar y revocar
El socio SHALL poder renovar un acceso (nuevo vencimiento de 30, 90 o 180 días desde hoy), cambiar sus secciones y el permiso de edición de metas, y revocarlo. Revocar MUST poder hacerse siempre, aun con la cadena suspendida o sin consentimiento vigente. Cualquier cambio MUST regir en la siguiente solicitud del profesional.

#### Scenario: Quitar el permiso de edición
- **GIVEN** un profesional con `puede_editar_metas`
- **WHEN** el socio lo quita
- **THEN** el siguiente intento de guardar metas se rechaza

#### Scenario: Revocar con cadena suspendida
- **GIVEN** una cadena suspendida
- **WHEN** el socio revoca un acceso
- **THEN** queda revocado

### Requirement: Nadie del gimnasio ve estos accesos
Ni el entrenador, ni el admin de sede, ni el jefe, ni el superadmin SHALL poder leer invitaciones, accesos ni lo que un profesional ve. Un socio MUST NOT poder leer ni tocar los accesos de otro socio ni de otra cadena.

#### Scenario: Admin lee accesos
- **GIVEN** el jefe de la cadena
- **WHEN** consulta la tabla de accesos
- **THEN** no obtiene ninguna fila

#### Scenario: Socio de otra cadena
- **GIVEN** una socia de otra cadena
- **WHEN** intenta revocar el acceso de un socio ajeno
- **THEN** se rechaza como si no existiera
