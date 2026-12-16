# aislamiento-entre-cadenas Specification

## Purpose
Garantiza que cada cadena cliente (por ejemplo, LEVEL GYM) es un espacio aislado: ninguna otra cadena puede ver ni modificar sus datos, y su estado comercial (activa, suspendida o de baja) limita lo que sus miembros pueden hacer.

## Requirements

### Requirement: Aislamiento de datos entre cadenas
El sistema MUST impedir que un usuario lea o modifique datos de una cadena en la que no tiene una membresía activa. El control SHALL aplicarse en la base de datos, de modo que se cumpla aunque el pedido no venga de la interfaz.

#### Scenario: Socio de otra cadena
- **GIVEN** un socio con membresía activa solo en "Cadena Sur"
- **WHEN** consulta las sedes de "Cadena Norte" directamente contra la API
- **THEN** no obtiene ninguna fila

#### Scenario: Administrador de otra cadena
- **GIVEN** el Jefe de Administradores de "Cadena Sur"
- **WHEN** intenta modificar el nombre de una sede de "Cadena Norte"
- **THEN** la operación no afecta ninguna fila

#### Scenario: Persona en dos cadenas
- **GIVEN** un socio con membresía activa en "Cadena Norte" y en "Cadena Sur"
- **WHEN** consulta las cadenas a las que pertenece
- **THEN** obtiene las dos, y de cada una solo los datos que su rol le permite ver

### Requirement: Membresía dada de baja
El sistema MUST dejar de dar acceso a los datos de una cadena cuando la membresía de la persona pasa a estado de baja, sin borrar la membresía (queda como historial).

#### Scenario: Socio dado de baja
- **GIVEN** un socio cuya membresía en "Cadena Norte" pasó a baja
- **WHEN** consulta las sedes de "Cadena Norte"
- **THEN** no obtiene ninguna fila y su membresía sigue existiendo con fecha de baja

### Requirement: Cadena suspendida en solo lectura
Cuando una cadena está suspendida, el sistema SHALL permitir que sus miembros sigan leyendo sus datos, y MUST rechazar cualquier alta, modificación o baja de datos de esa cadena hecha por sus miembros. Ningún dato se borra.

#### Scenario: Lectura permitida
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** un socio de esa cadena consulta sus sedes
- **THEN** las obtiene normalmente

#### Scenario: Escritura rechazada
- **GIVEN** "Cadena Norte" suspendida
- **WHEN** su Jefe de Administradores intenta crear una sede
- **THEN** la operación se rechaza con el código `CADENA_SUSPENDIDA`

### Requirement: Alcance del superadministrador de plataforma
El sistema SHALL permitir que un superadministrador de la plataforma cree cadenas, cambie su estado y su plan, y vea y gestione las sedes y membresías de cualquier cadena. La condición de superadministrador MUST poder asignarla solo la plataforma, nunca un usuario sobre sí mismo ni sobre otro desde la app.

#### Scenario: Alta de cadena
- **GIVEN** un superadministrador
- **WHEN** crea la cadena "Cadena Oeste"
- **THEN** la cadena queda creada en estado activa y con el módulo de QR de máquinas apagado

#### Scenario: Autoasignación prohibida
- **GIVEN** un usuario común
- **WHEN** intenta marcar su propio perfil como superadministrador
- **THEN** la operación no tiene efecto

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

### Requirement: Lo social no cruza cadenas ni roles
Las tablas sociales SHALL tener RLS forzada y leerse solo por RPC. Nadie MUST leer ni escribir datos sociales de otra cadena, y el staff (entrenador, admin de sede, jefe de administración, profesional) MUST NOT leer quién sigue a quién, los bloqueos ni las publicaciones, tampoco agregados por socio. La matriz de acceso pgTAP MUST incluir las tablas sociales.

#### Scenario: Admin del gimnasio
- **WHEN** el admin de la cadena consulta las tablas sociales directamente o por cualquier RPC
- **THEN** no obtiene ninguna fila

#### Scenario: Otra cadena
- **GIVEN** un socio con perfil social en Norte y en Sur
- **WHEN** lee su feed con la cadena activa Sur
- **THEN** solo ve publicaciones de Sur

### Requirement: El borrado de una cadena no toca a las otras
El borrado de una cadena MUST NOT cambiar ninguna fila ni archivo de otra cadena. La tabla de avance del borrado MUST quedar cerrada: solo el superadministrador la lee, por RPC.

#### Scenario: Otras cadenas intactas
- **GIVEN** la cantidad de filas de "Cadena Norte" en cada tabla con `gimnasio_id`
- **WHEN** termina el borrado de "Cadena Oeste"
- **THEN** "Cadena Norte" tiene exactamente las mismas cantidades

#### Scenario: Avance cerrado
- **WHEN** un socio o un administrador consulta la tabla de avance del borrado
- **THEN** no ve ninguna fila
