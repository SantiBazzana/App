# consentimientos

## ADDED Requirements

### Requirement: El texto del nutricionista nombra lo opcional
El texto de `compartir_nutricionista` SHALL publicarse en una versión nueva que diga que, además de comidas, agua y metas, el socio puede elegir compartir fotos de platos, peso, medidas y fotos de progreso, que cada una se elige aparte, y que el nutricionista puede habilitar «bajar grasa» a un menor. Quien ya compartía con la versión anterior MUST seguir compartiendo comidas, agua y metas, y MUST aceptar la versión nueva antes de prender una sección opcional.

#### Scenario: Socio que va a elegir
- **WHEN** un socio lee el consentimiento antes de elegir nutricionista
- **THEN** ve que fotos, peso y medidas solo se comparten si los activa uno por uno

#### Scenario: Vínculo de antes del cambio
- **GIVEN** un socio que eligió nutricionista con la versión anterior
- **WHEN** prende «Peso»
- **THEN** la app le pide aceptar la versión nueva y recién después lo comparte
