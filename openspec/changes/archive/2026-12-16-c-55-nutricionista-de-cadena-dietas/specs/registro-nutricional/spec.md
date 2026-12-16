# registro-nutricional

## MODIFIED Requirements

### Requirement: Nadie más lee datos de nutrición
El sistema MUST NOT devolver ni dejar escribir datos personales de nutrición de un socio a otro socio, a un socio de otra cadena, al entrenador (aunque el socio le comparta sus entrenamientos), al admin de sede, al jefe de administradores, al superadmin, a un nutricionista que el socio no eligió ni a un pedido anónimo. Las métricas del panel MUST NOT exponer datos de alimentación por socio.

#### Scenario: Admin del gimnasio
- **WHEN** el admin de sede o el jefe de administradores consultan registros de comida o sus ítems
- **THEN** no reciben ninguna fila

#### Scenario: Superadmin
- **WHEN** el superadmin consulta registros de comida, metas o recetas de un socio
- **THEN** no recibe ninguna fila

#### Scenario: Entrenador con datos compartidos
- **WHEN** un entrenador con el consentimiento "compartir entrenador" del socio consulta sus comidas
- **THEN** no recibe ninguna fila

## ADDED Requirements

### Requirement: Lectura acotada del nutricionista elegido
El nutricionista que el socio eligió SHALL leer el registro de comidas y las metas solo con las operaciones de `nutricionista-de-cadena`, y MUST NOT leer las tablas directo ni escribir en el registro de comidas.

#### Scenario: Nutricionista elegida consulta la tabla
- **WHEN** la nutricionista elegida consulta directo los registros de comida
- **THEN** no recibe ninguna fila
