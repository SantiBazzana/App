# autorizacion-del-tutor

## ADDED Requirements

### Requirement: Perfil social de menores
Un socio menor de 18 SHALL poder activar el perfil social solo con la autorización vigente de su tutor en esa cadena. Si el tutor revoca la autorización, la base MUST borrar lo social del menor en esa cadena igual que al retirar el consentimiento `perfil_social`.

#### Scenario: Menor sin autorización
- **GIVEN** un socio de 15 años sin autorización del tutor
- **WHEN** intenta activar el perfil social por RPC
- **THEN** la base lo rechaza con `REQUIERE_AUTORIZACION_TUTOR`

#### Scenario: Sin fecha de nacimiento
- **GIVEN** un socio sin fecha de nacimiento cargada
- **WHEN** intenta activar el perfil social
- **THEN** la base lo rechaza con `FALTA_FECHA_NACIMIENTO` y la app pide la fecha

#### Scenario: Revocación
- **GIVEN** un menor autorizado con perfil social y publicaciones
- **WHEN** el tutor revoca la autorización
- **THEN** se borran su perfil social, sus publicaciones, seguimientos y bloqueos en esa cadena
