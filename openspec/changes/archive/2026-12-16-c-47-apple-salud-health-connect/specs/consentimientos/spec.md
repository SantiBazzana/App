# consentimientos

## ADDED Requirements

### Requirement: Consentimiento de salud del teléfono
La app SHALL ofrecer el consentimiento opcional «Salud del teléfono», apagado por defecto y separado del de medidas corporales. Se pide al conectar y SHALL poder retirarse en Perfil → Privacidad. Su texto MUST decir qué se lee (peso y pasos), que el peso se guarda en las medidas y que los pasos no salen del teléfono.

#### Scenario: Onboarding
- **WHEN** una socia completa el alta sin activar opcionales
- **THEN** la salud del teléfono queda apagada

#### Scenario: Retirarlo desde Privacidad
- **GIVEN** un socio conectado
- **WHEN** apaga «Salud del teléfono» en Privacidad y confirma
- **THEN** queda registrado el retiro y la app deja de leer en el momento

### Requirement: Salud del teléfono para menores
Para otorgar `salud_telefono`, la base MUST exigir fecha de nacimiento y, si es menor de 18, la autorización del tutor vigente en esa cadena. Revocar la autorización del tutor MUST retirar también este consentimiento.

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 16 años sin autorización del tutor
- **WHEN** quiere conectar la salud del teléfono
- **THEN** ve que necesita la autorización, puede pedirla y no se muestra el permiso del sistema

#### Scenario: El tutor revoca
- **GIVEN** un socio de 16 años conectado con autorización vigente
- **WHEN** su tutor la revoca
- **THEN** `salud_telefono` queda retirado y la próxima importación se rechaza

### Requirement: La política de privacidad describe la salud del teléfono
La política de privacidad vigente SHALL decir qué se lee de Apple Salud y Health Connect, para qué, que los pasos no se envían, quién ve el peso importado, que no se usa para publicidad ni se vende, y cómo cortarlo. Al incorporarlo MUST publicarse una versión nueva, que se vuelve a aceptar.

#### Scenario: Desde el permiso de Android
- **WHEN** el socio toca el enlace de privacidad en la pantalla de permisos de Health Connect
- **THEN** se abre la app en la política de privacidad vigente, aunque no haya iniciado sesión
