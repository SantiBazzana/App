# plataforma-superadmin

## MODIFIED Requirements

### Requirement: Baja de una cadena
El superadministrador SHALL poder dar de baja una cadena activa o suspendida escribiendo su identificador; uno distinto MUST rechazarse con `CONFIRMACION_INVALIDA`. La baja MUST guardar su fecha, dejar la cadena en solo lectura y no borrar nada: el borrado es aparte, después de 30 días (`baja-de-cadena`). SHALL poder reactivarla mientras no se inició el borrado. La lista MUST ocultar bajas y borradas salvo que se pidan. Baja y reactivación MUST quedar en el registro.

#### Scenario: Dar de baja
- **GIVEN** "Cadena Oeste" activa con 120 socios
- **WHEN** la superadministradora escribe "cadena-oeste" y confirma la baja
- **THEN** la cadena queda en baja con la fecha de hoy, sus socios solo pueden leer y exportar sus datos, no se borra nada, y el registro guarda "dar_de_baja_cadena"

#### Scenario: Confirmación equivocada
- **WHEN** escribe "oeste" para confirmar la baja de "cadena-oeste"
- **THEN** se rechaza con `CONFIRMACION_INVALIDA` y la cadena no cambia

#### Scenario: Reactivar una cadena en baja
- **GIVEN** "Cadena Oeste" en baja y sin borrado iniciado
- **WHEN** la superadministradora la reactiva
- **THEN** vuelve a estar activa con todos sus datos y el registro guarda "reactivar_cadena"

#### Scenario: Lista sin bajas
- **GIVEN** una cadena en baja, una borrada y dos activas
- **WHEN** la superadministradora abre la lista de cadenas
- **THEN** ve solo las dos activas y un filtro "Mostrar bajas" que agrega las otras dos, con su insignia

#### Scenario: Escritura en una cadena de baja
- **GIVEN** "Cadena Oeste" en baja
- **WHEN** su Jefe de Administradores intenta crear una sede
- **THEN** se rechaza con `CADENA_SUSPENDIDA`
