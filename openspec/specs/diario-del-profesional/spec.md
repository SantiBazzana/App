# diario-del-profesional Specification

## Purpose

TBD - created by archiving change c-33-invitar-profesional-externo. Update Purpose after archive.

## Requirements

### Requirement: Entrada con código por email
La web SHALL permitir al profesional entrar pidiendo un código de 6 dígitos que llega a su email, sin contraseña ni formulario de registro. Sin sesión, `/profesional` MUST llevar a esa entrada y volver al destino después. Un email sin acceso vigente ni invitación MUST ver el mismo mensaje que uno inexistente.

#### Scenario: Entrar desde el mail
- **GIVEN** el profesional con una invitación
- **WHEN** abre el botón del mail, pide el código y lo ingresa
- **THEN** acepta la invitación y ve el diario del socio

#### Scenario: Código vencido o equivocado
- **WHEN** ingresa un código incorrecto o vencido
- **THEN** ve un error claro y puede pedir otro código

### Requirement: Lista de socios
`/profesional` SHALL listar, agrupados por cadena, los socios con acceso vigente: nombre, qué comparte, hasta cuándo y si puede editar metas. Un acceso vencido o revocado MUST NOT aparecer como vigente; el profesional ve un aviso de que terminó.

#### Scenario: Varios socios
- **GIVEN** un profesional con accesos de dos socios en la misma cadena
- **WHEN** abre `/profesional`
- **THEN** ve los dos, cada uno con lo que comparte

### Requirement: Diario en vivo dentro del alcance
Al abrir un socio el profesional SHALL ver los datos actuales de las secciones concedidas, desde la mayor entre `historial_desde` y el rango elegido hasta hoy. MUST NOT ver notas ni hora de comidas, comentarios del entrenador, email, fecha de nacimiento, ni secciones no concedidas. Las fotos SHALL servirse con direcciones firmadas de 10 minutos. Un menor MUST NOT mostrar fotos de progreso.

#### Scenario: Fuera del historial
- **GIVEN** un acceso con historial desde el 1/12
- **WHEN** el profesional pide el 15/11
- **THEN** ve los datos desde el 1/12

#### Scenario: Sección no concedida
- **GIVEN** un acceso sin medidas
- **WHEN** el profesional abre el diario
- **THEN** no hay sección de medidas ni se puede pedir su dato

#### Scenario: Consentimiento de nutrición retirado
- **GIVEN** un socio que retiró `registro_nutricional`
- **WHEN** el profesional abre su diario
- **THEN** no ve comidas, agua ni fotos de platos

#### Scenario: Medidas sin consentimiento
- **GIVEN** un socio que retiró `medidas_corporales`
- **WHEN** el profesional abre el diario
- **THEN** no ve medidas ni fotos de progreso

### Requirement: Edición de metas con permiso
Si el acceso tiene `puede_editar_metas`, el profesional SHALL poder guardar metas del socio (calorías, macros y agua, por tipo de día) y quedan con origen «profesional» y su autoría. Sin el permiso, la web MUST NOT ofrecer editar y la base MUST rechazar el intento. En cadena suspendida no se edita.

#### Scenario: Con permiso
- **GIVEN** un acceso con `puede_editar_metas`
- **WHEN** el profesional guarda 2.100 kcal para días de entreno
- **THEN** la meta queda con origen «profesional» y el socio recibe un aviso

#### Scenario: Sin permiso
- **GIVEN** un acceso sin `puede_editar_metas`
- **WHEN** se intenta guardar una meta
- **THEN** se rechaza

### Requirement: Habilitar «bajar grasa» en un menor
Un profesional con `puede_editar_metas` SHALL poder habilitar o quitar el objetivo «bajar grasa» a un socio menor de 18. Un tutor MUST NOT poder habilitarlo. La habilitación MUST perderse al revocar, vencer o quitar el permiso o el consentimiento.

#### Scenario: Habilitar
- **GIVEN** un socio de 16 años con tutor autorizado y un profesional con permiso
- **WHEN** el profesional habilita «bajar grasa»
- **THEN** el socio puede elegir ese objetivo mientras el acceso siga vigente

#### Scenario: Se revoca
- **GIVEN** un menor con «bajar grasa» habilitado
- **WHEN** el socio revoca al profesional
- **THEN** ya no puede elegir ese objetivo
