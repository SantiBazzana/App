# mails-transaccionales

## ADDED Requirements

### Requirement: Mail de invitación a un profesional
El mail de invitación SHALL decir quién invita, a qué cadena pertenece, qué podrá ver, si podrá editar metas y hasta cuándo, con un botón a la web de profesionales y una versión en texto plano. MUST NOT incluir datos de salud ni nutrición del socio. El nombre de quien invita MUST escaparse. Si el envío falla, la invitación queda «sin enviar» y MUST poder reenviarse.

#### Scenario: Invitación de Ana
- **WHEN** Ana invita a su nutricionista a ver comidas y editar metas por 90 días
- **THEN** el mail dice «Ana te invitó…», lista esas secciones y el vencimiento, y tiene un botón con el acento de la cadena

#### Scenario: Falla del proveedor
- **WHEN** el proveedor de mails devuelve error
- **THEN** la invitación figura «sin enviar» y la app ofrece reenviar
