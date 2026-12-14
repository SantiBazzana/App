## ADDED Requirements

### Requirement: Análisis de comida en la bandeja
La pantalla Notificaciones SHALL incluir los avisos de análisis de comida terminado, sin alimentos ni valores, contarlos como no leídos y, al tocarlos, abrir el resultado. Tocar la push MUST abrir el mismo lugar.

#### Scenario: Abrir desde la bandeja
- **GIVEN** un análisis listo después de un reintento
- **WHEN** el socio toca "Tu análisis de comida está listo"
- **THEN** se abre el resultado y la notificación queda leída

#### Scenario: La foto ya no está
- **GIVEN** una foto ya confirmada, descartada o vencida
- **WHEN** toca la notificación
- **THEN** la app lo lleva al diario
