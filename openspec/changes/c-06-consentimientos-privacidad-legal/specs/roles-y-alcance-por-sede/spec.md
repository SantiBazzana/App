## MODIFIED Requirements

### Requirement: Socios visibles para un entrenador
Un entrenador SHALL poder ver a los socios que tengan al menos una sede habitual en común con las sedes donde trabaja **y** que hayan dado, en esa cadena, el consentimiento vigente de compartir con el entrenador. MUST NO ver socios de otras sedes ni socios sin ese consentimiento, y MUST dejar de verlos en la consulta siguiente a que lo retiren.

#### Scenario: Sin consentimiento
- **GIVEN** un socio de la sede Centro que no dio el consentimiento de compartir con entrenadores
- **WHEN** un entrenador de la sede Centro pide sus socios visibles
- **THEN** ese socio no aparece

#### Scenario: Otra sede
- **GIVEN** un socio de la sede Norte que dio el consentimiento
- **WHEN** un entrenador que trabaja solo en la sede Centro pide sus socios visibles
- **THEN** ese socio no aparece

#### Scenario: Con consentimiento
- **GIVEN** un socio de la sede Centro que dio el consentimiento en su cadena
- **WHEN** un entrenador de la sede Centro pide sus socios visibles
- **THEN** ese socio aparece con su nombre y apellido
