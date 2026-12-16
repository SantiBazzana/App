# metas-nutricionales

## MODIFIED Requirements

### Requirement: Metas cargadas por un profesional
Una meta SHALL poder guardarse con origen «profesional» solo cuando la escribe un profesional con acceso vigente y `puede_editar_metas`, o el nutricionista de la cadena con vínculo vigente con ese socio, y la base MUST registrar su autoría. El socio MUST NOT poder guardar metas con ese origen, pero SHALL poder reemplazarlas por propias. Nadie más MUST poder tocarlas.

#### Scenario: Profesional sin permiso
- **GIVEN** un profesional con acceso de solo lectura
- **WHEN** guarda una meta
- **THEN** se rechaza y no cambia nada

#### Scenario: Socio finge origen profesional
- **WHEN** el socio intenta guardar una meta con origen «profesional»
- **THEN** se rechaza

#### Scenario: Acceso terminado u otra cadena
- **WHEN** un profesional o un nutricionista con el acceso terminado, o de otra cadena, guarda una meta
- **THEN** se rechaza y no cambia nada

#### Scenario: Nutricionista elegida
- **WHEN** la nutricionista elegida guarda 2.100 kcal para un socio adulto
- **THEN** la meta queda con origen «profesional» y su autoría

#### Scenario: Nutricionista que el socio no eligió
- **WHEN** otra nutricionista de la misma sede intenta guardar metas de ese socio
- **THEN** se rechaza con `SIN_PERMISO`

## ADDED Requirements

### Requirement: El nutricionista de la cadena y «bajar grasa» en menores
En esta versión, el nutricionista de la cadena MUST NOT poder habilitar ni guardar «bajar grasa» para un menor de 18, salvo que un profesional externo ya lo haya habilitado.

#### Scenario: Menor sin habilitación
- **WHEN** la nutricionista elegida guarda «bajar grasa» para un menor
- **THEN** se rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`
