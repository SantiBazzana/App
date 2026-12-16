# aislamiento-entre-cadenas

## ADDED Requirements

### Requirement: El borrado de una cadena no toca a las otras
El borrado de una cadena MUST NOT cambiar ninguna fila ni archivo de otra cadena. La tabla de avance del borrado MUST quedar cerrada: solo el superadministrador la lee, por RPC.

#### Scenario: Otras cadenas intactas
- **GIVEN** la cantidad de filas de "Cadena Norte" en cada tabla con `gimnasio_id`
- **WHEN** termina el borrado de "Cadena Oeste"
- **THEN** "Cadena Norte" tiene exactamente las mismas cantidades

#### Scenario: Avance cerrado
- **WHEN** un socio o un administrador consulta la tabla de avance del borrado
- **THEN** no ve ninguna fila
