# datos-del-titular

## ADDED Requirements

### Requirement: Dieta y vínculo en la exportación y el borrado
La exportación del socio SHALL incluir sus vínculos con nutricionistas (nombre, fechas) y las dietas que se le publicaron. Borrar la cuenta MUST eliminar vínculos, dietas, borradores y sus avisos. La exportación del gimnasio por baja de la cadena MUST NO incluirlos.

#### Scenario: Exportación
- **WHEN** un socio con dieta exporta sus datos
- **THEN** el archivo incluye la dieta publicada y quién la armó, sin el borrador

#### Scenario: Borrado
- **WHEN** un socio con dieta borra su cuenta
- **THEN** no queda ninguna fila de su dieta ni de su vínculo

### Requirement: Nutricionista que borra su cuenta
Una persona con rol de nutricionista MUST NO poder borrar su cuenta mientras tenga ese rol, igual que el resto del personal. Después de borrarla, las dietas que publicó SHALL seguir visibles para sus socios sin el nombre de quien las armó.

#### Scenario: Con el rol activo
- **WHEN** una nutricionista activa intenta borrar su cuenta
- **THEN** se rechaza y se le explica que primero le quiten el rol
