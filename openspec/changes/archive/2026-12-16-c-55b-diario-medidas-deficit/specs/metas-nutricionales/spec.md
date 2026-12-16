# metas-nutricionales

## MODIFIED Requirements

### Requirement: «Bajar grasa» en menores solo con aval de un profesional
Un socio menor de 18 años SHALL poder tener el objetivo «bajar grasa» únicamente mientras exista la habilitación cargada por un profesional de la salud con acceso vigente: un profesional externo con acceso vigente y `puede_editar_metas`, o el nutricionista de la cadena con el vínculo vigente. La autorización del tutor MUST NOT bastar. Sin fecha de nacimiento MUST seguir rechazándose.

#### Scenario: Con habilitación vigente
- **GIVEN** un menor con un profesional que habilitó el déficit
- **WHEN** guarda una meta con objetivo «bajar grasa»
- **THEN** se guarda

#### Scenario: Habilitación perdida
- **GIVEN** un menor cuyo acceso venció
- **WHEN** intenta guardar una meta nueva con «bajar grasa»
- **THEN** se rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`

#### Scenario: Habilitado por el nutricionista de la cadena
- **GIVEN** un menor cuyo nutricionista de la cadena habilitó el déficit
- **WHEN** el nutricionista guarda sus metas con objetivo «bajar grasa»
- **THEN** se guardan

#### Scenario: Vínculo terminado
- **GIVEN** un menor con el déficit habilitado por su nutricionista, que eligió a otro
- **WHEN** intenta guardar una meta nueva con «bajar grasa»
- **THEN** se rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`
