## MODIFIED Requirements

### Requirement: Usuarios anónimos sin acceso
El sistema MUST impedir que un pedido sin sesión iniciada lea o modifique cadenas, sedes, membresías, perfiles o invitaciones. La única excepción SHALL ser consultar el estado del servicio (activo, suspendido o baja) de una cadena por su identificador público, sin obtener ningún otro dato.

#### Scenario: Consulta anónima
- **WHEN** un pedido sin sesión consulta la lista de cadenas
- **THEN** no obtiene ninguna fila

#### Scenario: Estado del servicio sin sesión
- **WHEN** un pedido sin sesión consulta el estado del servicio de "Cadena Norte" por su identificador público
- **THEN** obtiene solo el estado ("activo", "suspendido" o "baja"), sin nombre, plan ni ningún otro dato

#### Scenario: Cadena inexistente
- **WHEN** un pedido sin sesión consulta el estado del servicio con un identificador que no existe
- **THEN** obtiene el mismo resultado que una cadena de baja, sin revelar si existe
