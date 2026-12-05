## ADDED Requirements

### Requirement: Metas guardadas por socio y cadena
El sistema SHALL guardar las metas del socio en la cadena de su app, con fecha de vigencia, tipo de día (entreno, descanso o todos), kcal entre 500 y 10 000, macros entre 0 y 1 000 g, agua opcional hasta 10 000 ml, objetivo obligatorio, origen y parámetros del cálculo. No SHALL haber dos metas del mismo socio, cadena y tipo de día con la misma vigencia.

#### Scenario: Meta duplicada
- **WHEN** un socio guarda una segunda meta de días de entreno con la misma fecha de vigencia
- **THEN** la base la rechaza

### Requirement: Origen de la meta en Fase 1
En Fase 1 el socio SHALL poder guardar metas de origen "calculada" o "manual", y MUST NOT guardar metas de origen "profesional".

#### Scenario: Origen profesional desde el teléfono
- **WHEN** un socio intenta guardar una meta con origen "profesional"
- **THEN** la base la rechaza

### Requirement: Déficit bloqueado para menores en la base
La base SHALL rechazar una meta con objetivo "bajar grasa" de una persona menor de 18 años según su fecha de nacimiento en esa cadena, al crearla y al modificarla, aunque tenga la autorización del tutor y el consentimiento de registro nutricional. Sin fecha de nacimiento en la cadena, SHALL rechazar también ese objetivo. En Fase 1 ninguna habilitación lo permite.

#### Scenario: Menor elige bajar grasa
- **WHEN** un socio de 16 años con autorización del tutor guarda una meta con objetivo "bajar grasa"
- **THEN** la base la rechaza

#### Scenario: Menor cambia su meta a bajar grasa
- **WHEN** un socio de 16 años cambia el objetivo de una meta existente a "bajar grasa"
- **THEN** la base lo rechaza

#### Scenario: Menor elige mantener
- **WHEN** un socio de 16 años guarda una meta con objetivo "mantener"
- **THEN** se guarda

#### Scenario: Adulto elige bajar grasa
- **WHEN** un socio de 30 años guarda una meta con objetivo "bajar grasa"
- **THEN** se guarda
