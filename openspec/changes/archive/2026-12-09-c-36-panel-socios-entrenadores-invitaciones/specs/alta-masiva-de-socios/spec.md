## ADDED Requirements

### Requirement: Alta masiva desde el panel del gimnasio
El Jefe de Administradores SHALL poder usar el alta masiva (validación, lote, mails, avance y reenvío) para cualquier sede activa de su cadena, y cada administrador de sede solo para sus sedes, con las mismas reglas que el superadministrador. Para un administrador de sede, una fila con una sede fuera de su alcance MUST marcarse como error de fila y no invitarse.

#### Scenario: Admin de sede con una fila de otra sede
- **GIVEN** la admin de Centro sube un CSV con 2 filas de Centro y 1 de Norte
- **WHEN** revisa el listado
- **THEN** las 2 de Centro quedan listas y la de Norte figura como "sede fuera de tu alcance"

#### Scenario: Entrenador
- **WHEN** un entrenador intenta revisar o confirmar un alta masiva
- **THEN** la operación se rechaza con `SIN_PERMISO`

### Requirement: Lotes visibles en el panel
El Jefe de Administradores SHALL ver todos los lotes de su cadena. El administrador de sede SHALL ver los lotes que creó y, dentro de cada lote, solo las personas de sus sedes.

#### Scenario: Jefe ve el avance
- **GIVEN** un lote creado por la admin de Centro
- **WHEN** el Jefe de la cadena abre Altas masivas
- **THEN** ve ese lote con cuántas personas se sumaron

#### Scenario: Admin de otra sede
- **GIVEN** un lote del jefe con personas de Centro y de Norte
- **WHEN** la admin de Centro abre Invitaciones
- **THEN** ve las invitaciones de Centro y no las de Norte
