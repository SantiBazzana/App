# metas-nutricionales

## ADDED Requirements

### Requirement: Metas cargadas por un profesional
Una meta SHALL poder guardarse con origen «profesional» solo cuando la escribe un profesional con acceso vigente y `puede_editar_metas`, y la base MUST registrar su autoría. El socio MUST NOT poder guardar metas con ese origen por su cuenta, y un profesional MUST NOT poder tocar metas de un socio sin acceso, de otra cadena o con el acceso vencido, revocado o sin permiso.

#### Scenario: Profesional sin permiso
- **GIVEN** un profesional con acceso de solo lectura
- **WHEN** guarda una meta
- **THEN** se rechaza y no cambia nada

#### Scenario: Socio finge origen profesional
- **WHEN** el socio intenta guardar una meta con origen «profesional»
- **THEN** se rechaza

### Requirement: «Bajar grasa» en menores solo con aval de un profesional
Un socio menor de 18 años SHALL poder tener el objetivo «bajar grasa» únicamente mientras exista un acceso vigente con `puede_editar_metas` y la habilitación cargada. La autorización del tutor MUST NOT bastar. Sin fecha de nacimiento MUST seguir rechazándose.

#### Scenario: Con habilitación vigente
- **GIVEN** un menor con un profesional que habilitó el déficit
- **WHEN** guarda una meta con objetivo «bajar grasa»
- **THEN** se guarda

#### Scenario: Habilitación perdida
- **GIVEN** un menor cuyo acceso venció
- **WHEN** intenta guardar una meta nueva con «bajar grasa»
- **THEN** se rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`
