# avisos-del-gimnasio Specification

## Purpose

TBD - created by archiving change c-43-push-avisos-recordatorios-resumen. Update Purpose after archive.

## Requirements

### Requirement: Mandar un aviso
El Jefe de Administradores y el administrador de sede SHALL poder mandar un aviso con título (hasta 60 caracteres) y texto (hasta 300) a un segmento de socios activos. Al mandarlo, cada destinatario MUST recibir una notificación, y una push si la tiene encendida. Un aviso enviado MUST NO poder editarse ni borrarse. Con la cadena suspendida MUST rechazarse con `CADENA_SUSPENDIDA`.

#### Scenario: Aviso a toda la cadena
- **WHEN** el Jefe de "Cadena Norte" manda un aviso a toda la cadena
- **THEN** cada socio activo de la cadena tiene una notificación del aviso, y ninguno de "Cadena Sur"

#### Scenario: Texto demasiado largo
- **WHEN** alguien manda un aviso con un título de 61 caracteres
- **THEN** se rechaza con `DATOS_INVALIDOS`

### Requirement: Segmentos de un aviso
Un aviso SHALL ir a toda la cadena o a una sede (por las sedes habituales del socio), y a todos esos socios o solo a los que están en riesgo según RN-GI-01 y el umbral de la cadena, calculado al mandar. Antes de confirmar, el panel SHALL mostrar cuántos socios lo recibirán, sin nombres. Un segmento vacío MUST rechazarse con `SIN_DESTINATARIOS`.

#### Scenario: Socios en riesgo de una sede
- **GIVEN** la sede Centro con 40 socios activos, 6 de ellos en riesgo
- **WHEN** la administradora de Centro elige Centro y "solo socios en riesgo"
- **THEN** el panel anuncia 6 destinatarios y, al confirmar, solo esos 6 reciben el aviso

#### Scenario: Desde Socios en riesgo
- **WHEN** el Jefe toca "Mandar un aviso" en Métricas → Socios en riesgo con la sede Norte filtrada
- **THEN** se abre el formulario con la sede Norte y "solo socios en riesgo" elegidos

### Requirement: Quién manda a quién
El Jefe SHALL poder mandar a toda la cadena o a cualquier sede; el administrador de sede, solo a sus sedes. El entrenador, el socio y el superadmin MUST NO poder mandar avisos de una cadena. Cualquier intento fuera de alcance MUST rechazarse con `SIN_PERMISO`.

#### Scenario: Admin de sede a toda la cadena
- **WHEN** la administradora de Centro intenta mandar un aviso a toda la cadena
- **THEN** se rechaza con `SIN_PERMISO`

#### Scenario: Entrenador
- **WHEN** un entrenador llama a `crear_aviso`
- **THEN** se rechaza con `SIN_PERMISO`

### Requirement: Límite diario
Una cadena SHALL poder mandar hasta 5 avisos por día, contados en su zona horaria. El sexto MUST rechazarse con `LIMITE_DIARIO`, y el panel MUST decir cuántos quedan.

#### Scenario: Sexto aviso del día
- **GIVEN** una cadena que ya mandó 5 avisos hoy
- **WHEN** el Jefe manda otro
- **THEN** se rechaza con `LIMITE_DIARIO`

### Requirement: Historial de avisos
El panel SHALL listar los avisos de la cadena con fecha, autor, destino y cantidad de destinatarios: el Jefe, todos; el administrador de sede, los de sus sedes y los de toda la cadena. MUST NO mostrar quiénes los recibieron, quiénes los leyeron ni las preferencias de los socios.

#### Scenario: Admin de otra sede
- **GIVEN** un aviso mandado solo a la sede Norte
- **WHEN** la administradora de Centro abre Avisos
- **THEN** no lo ve en el historial
