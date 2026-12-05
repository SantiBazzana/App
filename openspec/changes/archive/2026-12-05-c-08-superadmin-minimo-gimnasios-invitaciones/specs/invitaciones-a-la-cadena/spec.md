## ADDED Requirements

### Requirement: Revocación de invitaciones por el superadministrador
El superadministrador SHALL poder revocar cualquier invitación vigente. Una invitación revocada MUST dejar de poder canjearse en ese momento, y su canje se informa como inexistente. Nadie más puede revocar desde la plataforma.

#### Scenario: Revocar un código filtrado
- **GIVEN** una invitación de socio de "Cadena Norte" con usos disponibles
- **WHEN** la superadministradora la revoca y después alguien intenta canjearla
- **THEN** el canje se rechaza con `INVITACION_INEXISTENTE`

#### Scenario: Revocación sin permiso
- **WHEN** un socio intenta revocar una invitación
- **THEN** la operación se rechaza con `SIN_PERMISO`

### Requirement: Nombre y estado de envío de una invitación individual
Una invitación individual SHALL poder guardar el nombre de la persona invitada, para saludarla en el mail. También SHALL guardar cuándo se le mandó el último mail, cuántos se mandaron y el último error de envío. Estos datos MUST ser visibles solo para quienes ya pueden ver esa invitación.

#### Scenario: Invitación con nombre
- **WHEN** se crea una invitación individual para Ana, con su email
- **THEN** la invitación guarda el nombre "Ana" y figura sin enviar hasta que salga el mail

#### Scenario: Socio de la cadena
- **WHEN** un socio de "Cadena Norte" consulta invitaciones
- **THEN** no obtiene ninguna fila ni ningún nombre de invitado
