# socios-del-gimnasio Specification

## Purpose

Define qué socios ve cada rol en el panel del gimnasio según su alcance (la administración, los de las sedes a su cargo; el entrenador, solo los que le comparten su progreso), y cómo se invita y se da de baja a un socio sin borrar sus datos.

## Requirements

### Requirement: Listado de socios del alcance
El panel SHALL mostrar al Jefe de Administradores los socios de toda la cadena y a cada administrador de sede los socios que tienen, o tenían al darse de baja, una de sus sedes. Cada fila MUST mostrar nombre, email, sedes, estado (activo o de baja) y fecha de alta o baja, y SHALL poder buscarse por nombre o email (sin distinguir acentos ni mayúsculas) y filtrarse por sede y estado, de a 50 por página. El listado MUST NO incluir datos de alimentación, medidas ni entrenamientos (RN-GI-04).

#### Scenario: Admin de sede
- **GIVEN** la admin de la sede Centro de "Cadena Norte"
- **WHEN** abre Socios
- **THEN** ve los socios con sede Centro y no ve a un socio que solo tiene la sede Norte

#### Scenario: Jefe de Administradores
- **WHEN** el Jefe de "Cadena Norte" abre Socios
- **THEN** ve los socios de todas las sedes de la cadena y ninguno de "Cadena Sur"

#### Scenario: Buscar sin acentos
- **GIVEN** una socia llamada "Sofía Núñez"
- **WHEN** el jefe busca "sofia nunez"
- **THEN** la encuentra

#### Scenario: Sin datos de alimentación
- **WHEN** se consulta el listado de socios
- **THEN** la respuesta no tiene ninguna columna de comidas, calorías, macros, medidas ni entrenamientos

#### Scenario: Otra cadena por la API
- **WHEN** la jefa de "Cadena Sur" pide el listado de "Cadena Norte"
- **THEN** la operación se rechaza con `SIN_PERMISO`

### Requirement: Socios visibles para el entrenador en el panel
El entrenador SHALL ver en Socios, solo para leer, los socios de sus sedes que le dieron el consentimiento de compartir su progreso, con nombre, sedes y la fecha de su último entrenamiento visible, ordenados del que entrenó más recientemente al que hace más que no entrena. Cada socio SHALL abrir su ficha de seguimiento. MUST NO ver emails, socios sin consentimiento, socios de baja ni acciones de invitar o dar de baja.

#### Scenario: Entrenadora
- **WHEN** la entrenadora de Centro abre Socios
- **THEN** ve solo a quienes le comparten su progreso, sin email y sin botones de gestión

#### Scenario: Entrenador intenta dar de baja
- **WHEN** un entrenador llama a la acción de baja de un socio
- **THEN** la operación se rechaza con `SIN_PERMISO` y nada cambia

#### Scenario: Última actividad visible
- **GIVEN** una socia que entrenó ayer con un entrenamiento no visible y hace una semana con uno visible
- **WHEN** la entrenadora de Centro abre Socios
- **THEN** ve como último entrenamiento el de hace una semana

#### Scenario: Abrir la ficha
- **WHEN** la entrenadora toca a una socia de la lista
- **THEN** se abre la ficha de seguimiento de esa socia

#### Scenario: La entrenadora que también es socia
- **GIVEN** una entrenadora de Centro que también es socia de Centro y comparte sus entrenamientos
- **WHEN** abre Socios
- **THEN** no se ve a sí misma en la lista

### Requirement: Baja de un socio
El Jefe de Administradores y el administrador de sede que alcanza al socio SHALL poder darlo de baja de la cadena después de confirmar. La membresía MUST pasar a baja con su fecha y sus sedes cerrarse en ese momento, y MUST NO borrarse ningún dato personal del socio: entrenamientos, rutinas, medidas, alimentación y consentimientos se conservan (RN-TE-02). Desde ese momento el socio deja de acceder a la cadena y ningún entrenador lo ve. Nadie SHALL poder darse de baja a sí mismo desde el panel.

#### Scenario: Dar de baja
- **GIVEN** un socio activo de la sede Centro con entrenamientos registrados
- **WHEN** la admin de Centro lo da de baja y confirma
- **THEN** figura "de baja" con la fecha de hoy y sus entrenamientos siguen existiendo

#### Scenario: Fuera de su alcance
- **WHEN** la admin de Centro intenta dar de baja a un socio que solo tiene la sede Norte
- **THEN** la operación se rechaza con `SIN_PERMISO`

#### Scenario: Volver a sumarlo
- **GIVEN** un socio de baja
- **WHEN** el jefe lo vuelve a invitar y el socio canjea la invitación
- **THEN** su membresía vuelve a estar activa con sus datos anteriores

#### Scenario: Staff no es socio
- **WHEN** se intenta dar de baja con esta acción la membresía de un entrenador
- **THEN** la operación se rechaza y la membresía no cambia

### Requirement: Invitar a un socio desde el panel
El Jefe de Administradores y los administradores de sede SHALL poder invitar a una persona como socia de una sede de su alcance de dos formas: por email (invitación de un uso atada al email, vence en 30 días, con mail con la marca de la cadena y el nombre de la persona) o con un enlace y QR de un solo uso, sin email, que vence en 7 días. SHALL ver las invitaciones vigentes de su alcance y poder reenviar el mail (con email, respetando 10 minutos entre envíos) o revocarlas.

#### Scenario: Por email
- **WHEN** la admin de Centro invita a "nueva.socia@ejemplo.test" en Centro
- **THEN** se crea una invitación de un uso atada a ese email y le llega el mail con la marca de "Cadena Norte"

#### Scenario: Enlace de un uso
- **WHEN** el jefe pide un enlace para la sede Norte
- **THEN** ve el enlace `/invitacion/<código>` y su QR, que vencen en 7 días y valen para una sola persona

#### Scenario: Sede fuera de su alcance
- **WHEN** la admin de Centro intenta invitar en la sede Norte
- **THEN** la operación se rechaza con `SIN_PERMISO`

#### Scenario: Revocar
- **GIVEN** una invitación pendiente de la sede Centro
- **WHEN** la admin de Centro la revoca
- **THEN** su canje se rechaza con `INVITACION_INEXISTENTE`

### Requirement: Fecha de alta al volver
Cuando un socio dado de baja vuelve con una invitación, su membresía SHALL quedar activa con la fecha de ese día como alta. El panel MUST mostrar esa fecha, y el riesgo de abandono y la retención MUST contarse desde ella.

#### Scenario: Vuelve después de un año
- **GIVEN** un socio de baja que había entrado hace dos años y no entrena hace uno
- **WHEN** canjea hoy una invitación nueva
- **THEN** figura activo con alta de hoy, conserva sus datos anteriores y no aparece en riesgo

#### Scenario: Ya era socio
- **GIVEN** un socio activo
- **WHEN** abre otra invitación de la misma cadena
- **THEN** su fecha de alta no cambia
