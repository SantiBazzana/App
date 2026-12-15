# consentimientos

## MODIFIED Requirements

### Requirement: Consentimientos separados y opcionales
La app SHALL ofrecer por separado los consentimientos de registro nutricional, fotos con IA, medidas corporales, compartir con el entrenador y compartir con un profesional, todos desactivados por defecto. Ninguno MUST ser condición para usar la app.

#### Scenario: Onboarding sin aceptar opcionales
- **GIVEN** una socia en el onboarding
- **WHEN** acepta términos y privacidad y deja todos los demás desactivados
- **THEN** entra a las pestañas y no tiene ningún consentimiento opcional activo

#### Scenario: Medidas corporales en Privacidad
- **WHEN** un socio abre Perfil → Privacidad
- **THEN** ve el consentimiento de medidas corporales, apagado si nunca lo dio, y lo puede activar o retirar

## ADDED Requirements

### Requirement: Medidas y fotos con consentimiento
La sección Cuerpo de Progreso SHALL pedir el consentimiento `medidas_corporales` antes de mostrar o permitir cargar medidas y fotos de progreso. El texto MUST decir que las ve solo el socio, que ni el entrenador ni el gimnasio las ven, y que las medidas se pueden compartir con un profesional invitado y las fotos nunca.

#### Scenario: Primera vez
- **GIVEN** un socio adulto sin el consentimiento de medidas corporales
- **WHEN** toca la tarjeta Cuerpo
- **THEN** ve qué se guarda y quién lo ve, y un botón para activarlo; al activarlo entra a Cuerpo

### Requirement: Medidas para menores
La base MUST rechazar el consentimiento `medidas_corporales` de quien no tiene fecha de nacimiento en esa cadena (`FALTA_FECHA_NACIMIENTO`) y de un menor de 18 sin autorización del tutor vigente (`REQUIERE_AUTORIZACION_TUTOR`), con la misma regla que el registro nutricional. Revocar la autorización del tutor MUST retirar también este consentimiento.

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 15 años sin autorización del tutor
- **WHEN** intenta activar medidas corporales
- **THEN** ve que necesita la autorización de su tutor y puede pedirla

#### Scenario: Tutor revoca
- **GIVEN** una socia de 16 años con autorización del tutor y medidas corporales activo
- **WHEN** el tutor revoca la autorización
- **THEN** el consentimiento de medidas corporales queda retirado y ella deja de ver sus medidas

### Requirement: La política de privacidad describe medidas y fotos de progreso
La política de privacidad vigente SHALL decir qué son las medidas corporales y las fotos de progreso, que las ve solo el socio, que el gimnasio y el entrenador no las ven, que nunca entran en el enlace ni en el informe PDF, y que las fotos de progreso son solo para mayores de 18. Al incorporarlo MUST publicarse una versión nueva, que se vuelve a aceptar.

#### Scenario: Socio que aceptó la versión anterior
- **GIVEN** un socio que aceptó la versión de la política anterior a las medidas
- **WHEN** abre la app después de la actualización
- **THEN** se le pide aceptar la versión nueva antes de seguir
