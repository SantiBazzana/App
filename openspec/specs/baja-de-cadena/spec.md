# baja-de-cadena Specification

## Purpose

Define qué pasa cuando una cadena cliente termina su contrato: la baja en solo lectura con plazo de 30 días, los datos que se lleva el gimnasio y el borrado definitivo, sin afectar a otras cadenas.

## Requirements

### Requirement: Plazo antes del borrado
Una cadena dada de baja SHALL guardar la fecha de la baja y MUST NOT poder borrarse hasta que pasen 30 días. Durante el plazo sigue en solo lectura y el superadministrador puede reactivarla. Una vez iniciado el borrado MUST NOT poder reactivarse.

#### Scenario: Borrar antes de tiempo
- **GIVEN** "Cadena Oeste" dada de baja hace 10 días
- **WHEN** la superadministradora intenta iniciar el borrado
- **THEN** se rechaza con `PLAZO_NO_VENCIDO` y no se borra nada

#### Scenario: Reactivar durante el plazo
- **GIVEN** "Cadena Oeste" dada de baja hace 10 días
- **WHEN** la superadministradora la reactiva
- **THEN** vuelve a estar activa con todo y la fecha de baja se limpia

#### Scenario: Reactivar con el borrado iniciado
- **GIVEN** el borrado de "Cadena Oeste" iniciado
- **WHEN** la superadministradora intenta reactivarla
- **THEN** se rechaza con `BORRADO_INICIADO`

### Requirement: Exportación para el gimnasio
El superadministrador SHALL poder generar, para una cadena en baja, un ZIP con un CSV por tema: sedes, personal y socios (nombre, email, rol, sedes y fecha de alta), ejercicios, máquinas, plantillas de rutinas, desafíos y métricas agregadas de 12 meses por sede. Se descarga por un enlace de 24 horas y queda en el registro de acciones.

#### Scenario: Generar el archivo
- **GIVEN** "Cadena Oeste" en baja con 2 sedes y 120 socios
- **WHEN** la superadministradora genera la exportación
- **THEN** recibe un enlace a un ZIP con `sedes.csv` de 2 filas y `socios.csv` de 120, y el registro guarda "exportar_cadena"

#### Scenario: Cadena activa
- **WHEN** se pide la exportación de una cadena activa
- **THEN** se rechaza con `ESTADO_INVALIDO`

### Requirement: Nada personal en la exportación del gimnasio
La exportación para el gimnasio MUST NOT incluir entrenamientos, series, nutrición, medidas, fotos, consentimientos ni otros datos de los socios fuera de nombre, email, rol, sedes y fecha de alta (RN-TE-02).

#### Scenario: Lo personal no sale
- **GIVEN** un socio con entrenamientos, comidas y medidas
- **WHEN** se genera la exportación de su cadena
- **THEN** el archivo tiene su nombre, email, sedes y alta, y ninguno de esos datos

### Requirement: Confirmación del borrado definitivo
El borrado SHALL iniciarse solo por el superadministrador, con la cadena en baja y el plazo vencido, escribiendo el identificador de la cadena. Antes de confirmar MUST mostrar cuántos socios, personas del personal, cuentas y archivos se van a borrar. Un identificador distinto MUST rechazarse con `CONFIRMACION_INVALIDA`.

#### Scenario: Confirmar
- **GIVEN** "Cadena Oeste" en baja hace 31 días
- **WHEN** la superadministradora ve "120 socios, 6 del personal, 118 cuentas, 2.340 archivos" y escribe "cadena-oeste"
- **THEN** el borrado se inicia y el registro guarda "iniciar_borrado_cadena"

#### Scenario: Otro rol
- **WHEN** el Jefe de Administradores de "Cadena Oeste" llama a iniciar el borrado
- **THEN** se rechaza con `SIN_PERMISO`

### Requirement: Qué borra
El borrado SHALL eliminar todas las filas de la cadena en todas las tablas, los archivos de la cadena y de sus personas en todos los buckets, y las cuentas de las personas que no tengan membresía en otra cadena. MUST NOT borrar la cuenta del superadministrador ni nada de otra cadena. Una persona con membresía en otra cadena MUST conservar su cuenta y todo lo de la otra cadena.

#### Scenario: Sin rastros
- **GIVEN** el borrado de "Cadena Oeste" terminado
- **WHEN** se busca su identificador en cada tabla que tiene `gimnasio_id`, salvo la fila de la cadena y el registro de acciones
- **THEN** no hay ninguna fila, y los buckets no tienen archivos de la cadena

#### Scenario: Persona de dos cadenas
- **GIVEN** una socia de "Cadena Oeste" y de "Cadena Norte"
- **WHEN** termina el borrado de "Cadena Oeste"
- **THEN** conserva su cuenta y sus entrenamientos, comidas y fotos de "Cadena Norte" quedan iguales

#### Scenario: Persona solo de esa cadena
- **WHEN** termina el borrado
- **THEN** un socio que solo estaba en "Cadena Oeste" ya no tiene cuenta

### Requirement: Avance retomable
El borrado SHALL avanzar por tandas y por etapas (archivos, personas, cadena, cuentas) y mostrar el avance. Si se interrumpe, MUST poder continuarse desde la etapa en la que quedó, sin errores ni borrar de más. Las cuentas MUST borrarse al final, revisando otra vez que no tengan otra cadena.

#### Scenario: Se corta
- **GIVEN** un borrado que se frenó con 120 de 340 personas hechas
- **WHEN** la superadministradora toca «Continuar»
- **THEN** sigue desde la persona 121 hasta terminar

#### Scenario: Se suma a otra cadena en el medio
- **GIVEN** un socio de "Cadena Oeste" que se suma a "Cadena Norte" mientras corre el borrado
- **WHEN** llega la etapa de cuentas
- **THEN** su cuenta no se borra

### Requirement: Qué queda después
Terminado el borrado SHALL quedar la fila de la cadena en estado `borrada` con nombre, identificador y las fechas de alta, baja y borrado, y el registro de acciones. MUST NOT quedar logo, color, nombre de la app ni ningún dato de personas. El registro SHALL guardar "terminar_borrado_cadena" con las cantidades.

#### Scenario: Cadena borrada en la lista
- **WHEN** la superadministradora pide ver las bajas
- **THEN** "Cadena Oeste" aparece con la insignia «Borrada» y su detalle muestra solo el nombre y las fechas
