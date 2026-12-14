## ADDED Requirements

### Requirement: El gasto de IA no depende de las fotos

La plataforma SHALL conservar, por cadena, día y modelo, los tokens y el costo estimado de todos los intentos de análisis. Borrar una foto, por cualquier vía, MUST NOT reducir ese gasto. El gasto conservado MUST NOT identificar a la persona, la foto ni el análisis, ni contener datos de la comida. Solo el servidor SHALL acceder.

#### Scenario: Borrado de una foto analizada

- **WHEN** el titular o la limpieza diaria borran una foto con un análisis hecho
- **THEN** el gasto de la cadena no cambia y el análisis y su respuesta se borran

#### Scenario: Borrado de la cuenta

- **WHEN** se borran los datos de una persona en una cadena
- **THEN** el gasto de la cadena no cambia y no queda nada que la identifique

#### Scenario: Reintentos

- **WHEN** un análisis suma varios intentos
- **THEN** el gasto registrado es la suma de todos, sin contar ninguno dos veces

#### Scenario: Foto borrada durante el análisis

- **WHEN** la foto se borra mientras el modelo está respondiendo
- **THEN** el gasto de ese intento queda registrado igual

#### Scenario: Acceso desde el teléfono

- **WHEN** un usuario autenticado o anónimo intenta leer o escribir el gasto
- **THEN** la base lo rechaza
