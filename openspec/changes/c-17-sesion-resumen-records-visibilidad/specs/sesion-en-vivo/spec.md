## MODIFIED Requirements

### Requirement: Terminar la sesión
"Terminar" SHALL pedir confirmación, y si hay series sin marcar la confirmación SHALL decir cuántas. Las series sin marcar SHALL guardarse como no hechas: MUST NOT contar para el volumen ni para los récords. Una sesión sin ninguna serie marcada MUST NOT terminarse: la app SHALL ofrecer seguir o descartarla. Al terminar, el entrenamiento SHALL quedar guardado y pendiente de sincronizar, el descanso en curso MUST cancelarse y la app SHALL mostrar el resumen.

#### Scenario: Terminar con series sin marcar
- **GIVEN** una sesión con 10 series marcadas y 2 sin marcar
- **WHEN** el socio toca "Terminar"
- **THEN** la confirmación dice que quedan 2 series sin marcar
- **AND** al confirmar, el entrenamiento queda guardado con las 12 series, 2 de ellas como no hechas
- **AND** la app muestra el resumen del entrenamiento

#### Scenario: Terminar sin nada marcado
- **GIVEN** una sesión sin series marcadas
- **WHEN** el socio toca "Terminar"
- **THEN** la app no la termina y ofrece seguir entrenando o descartarla

#### Scenario: Terminar sin conexión
- **GIVEN** un socio sin conexión con 12 series marcadas
- **WHEN** termina la sesión
- **THEN** el entrenamiento queda pendiente de sincronizar
- **AND** se manda solo cuando vuelve la conexión

#### Scenario: Visibilidad al terminar
- **GIVEN** un socio con el consentimiento "compartir con el entrenador" vigente y la preferencia de visible por defecto activada
- **WHEN** termina la sesión
- **THEN** el entrenamiento queda guardado como visible para el entrenador
