# consentimientos

## ADDED Requirements

### Requirement: Retirar «compartir con profesionales» corta los accesos
Retirar `compartir_profesional` SHALL revocar de inmediato todos los accesos de profesionales e invitaciones pendientes de esa cadena, además de los enlaces. Volver a otorgarlo MUST NOT reactivarlos.

#### Scenario: Retiro
- **GIVEN** un socio con dos profesionales y una invitación pendiente
- **WHEN** retira «compartir con un profesional»
- **THEN** los dos accesos quedan revocados, la invitación cancelada, y ninguno ve datos en la siguiente solicitud

### Requirement: Retirar medidas o nutrición vacía esas secciones
Retirar `medidas_corporales` SHALL dejar a los profesionales sin medidas ni fotos de progreso, y retirar `registro_nutricional` sin comidas, agua ni fotos de platos, sin revocar el resto del acceso.

#### Scenario: Retira medidas
- **GIVEN** un profesional con medidas y comidas
- **WHEN** el socio retira `medidas_corporales`
- **THEN** el profesional sigue viendo comidas y deja de ver medidas
