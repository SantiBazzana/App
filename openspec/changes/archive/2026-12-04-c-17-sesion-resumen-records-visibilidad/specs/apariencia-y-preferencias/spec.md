## ADDED Requirements

### Requirement: Visibilidad por defecto para el entrenador
El socio SHALL poder elegir en su perfil "Mis entrenamientos visibles para mi entrenador por defecto". La preferencia está apagada de entrada y se guarda por cadena, como las demás. MUST aplicarse solo mientras el consentimiento "compartir con el entrenador" esté vigente. Sin él, la opción SHALL verse deshabilitada, con un acceso a Privacidad.

#### Scenario: Activar la preferencia
- **GIVEN** un socio con el consentimiento "compartir con el entrenador" vigente
- **WHEN** activa la preferencia en su perfil
- **THEN** los entrenamientos que termine después empiezan como visibles para su entrenador

#### Scenario: Sin consentimiento
- **GIVEN** un socio sin el consentimiento "compartir con el entrenador"
- **WHEN** abre la preferencia en su perfil
- **THEN** la ve deshabilitada, con una explicación y un acceso a Privacidad

#### Scenario: Retira el consentimiento
- **GIVEN** un socio con la preferencia activada
- **WHEN** retira el consentimiento "compartir con el entrenador" y termina una sesión
- **THEN** el entrenamiento queda privado

#### Scenario: Preferencia por cadena
- **GIVEN** una socia con la preferencia activada en "Cadena Norte"
- **WHEN** termina una sesión en la app de "Cadena Sur"
- **THEN** se usa su preferencia de "Cadena Sur", que está apagada

#### Scenario: Nadie más cambia la preferencia
- **WHEN** otro usuario intenta cambiar la preferencia de un socio
- **THEN** el servidor lo rechaza
