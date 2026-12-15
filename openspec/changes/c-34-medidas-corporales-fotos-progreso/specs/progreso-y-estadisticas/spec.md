# progreso-y-estadisticas

## ADDED Requirements

### Requirement: Tarjeta Cuerpo
La pantalla de Progreso SHALL mostrar una tarjeta «Cuerpo» con el último peso cargado, su fecha y la variación contra la medición de peso anterior, en la unidad del socio. Sin mediciones de peso, SHALL invitar a cargar la primera. Sin el consentimiento de medidas corporales, la tarjeta MUST NOT mostrar datos y SHALL llevar al pedido del consentimiento. Tocar la tarjeta SHALL abrir la pantalla Cuerpo con los segmentos Medidas y Fotos.

#### Scenario: Con mediciones
- **GIVEN** un socio con peso 80 kg el 1 de diciembre y 79,2 kg hoy
- **WHEN** abre Progreso
- **THEN** la tarjeta Cuerpo muestra 79,2 kg, la fecha de hoy y −0,8 kg

#### Scenario: Sin conexión
- **WHEN** un socio sin conexión abre Progreso
- **THEN** la tarjeta Cuerpo dice que necesita conexión y el resto de Progreso se ve con lo guardado en el teléfono
