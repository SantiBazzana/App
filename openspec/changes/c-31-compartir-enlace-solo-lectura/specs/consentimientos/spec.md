# consentimientos

## ADDED Requirements

### Requirement: Retirar compartir con un profesional anula los enlaces
Retirar `compartir_profesional` SHALL revocar todos los enlaces de la persona en esa cadena. Volver a otorgarlo MUST NOT reactivarlos.

#### Scenario: Retiro y nuevo otorgamiento
- **GIVEN** un socio con un enlace vigente en «Cadena Norte»
- **WHEN** retira el consentimiento y lo vuelve a otorgar
- **THEN** el enlace sigue sin funcionar
