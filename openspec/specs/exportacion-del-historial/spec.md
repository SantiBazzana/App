# exportacion-del-historial Specification

## Purpose

Cómo el socio exporta su historial de entrenamiento de la cadena activa desde Perfil: un CSV con una fila por serie completada (incluido el calentamiento), con el peso en su unidad, en un formato que abre bien en planillas en español (UTF-8 con BOM, `;` y coma decimal), que necesita conexión, suma lo que el teléfono todavía no sincronizó y se comparte con la hoja del sistema (C-19).

## Requirements

### Requirement: Una fila por serie
El socio SHALL poder exportar su historial de entrenamiento de la cadena activa en un archivo CSV con una fila por serie. MUST entrar cada serie completada y no borrada de sus entrenamientos terminados y no borrados, incluidas las de calentamiento. MUST NOT entrar series sin completar, series borradas ni entrenamientos borrados, en curso o de otra cadena.

#### Scenario: Cantidad de filas
- **WHEN** el socio tiene 2 entrenamientos terminados con 7 y 5 series completadas
- **THEN** el archivo tiene un encabezado y 12 filas

#### Scenario: Calentamiento
- **WHEN** un entrenamiento tiene una serie de calentamiento completada
- **THEN** esa serie está en el archivo con el tipo "Calentamiento"

#### Scenario: Serie sin completar
- **WHEN** un entrenamiento tiene una serie que el socio no marcó como hecha
- **THEN** esa serie no está en el archivo

#### Scenario: Otra persona u otra cadena
- **WHEN** el socio exporta su historial en "Cadena Norte"
- **THEN** el archivo no tiene series de otra persona ni de sus entrenamientos en "Cadena Sur"

### Requirement: Columnas del archivo
Cada fila SHALL tener, en este orden: fecha y hora local del entrenamiento, título del entrenamiento, ejercicio, tipo de ejercicio, número de serie, tipo de serie, peso, repeticiones, duración en segundos, distancia en metros, RPE y RIR. Un valor que la serie no tiene MUST quedar vacío. Los encabezados y las etiquetas MUST estar en español rioplatense.

#### Scenario: Serie de peso y repeticiones
- **WHEN** la serie es de 60 kg por 10 repeticiones con RPE 8,5
- **THEN** la fila tiene "60" en peso, "10" en repeticiones, "8,5" en RPE y vacíos la duración, la distancia y el RIR

#### Scenario: Serie de distancia
- **WHEN** la serie es de cinta con 1500 metros en 600 segundos
- **THEN** la fila tiene "1500" en distancia, "600" en duración y el peso vacío

### Requirement: Unidad del peso
El peso SHALL ir en la unidad de presentación que eligió el socio. Si eligió libras, el encabezado MUST decir "Peso (lb)" y el valor MUST ser la conversión del kilo guardado, redondeada a dos decimales. Si eligió kilos, el encabezado MUST decir "Peso (kg)". La distancia MUST ir en metros y la duración en segundos.

#### Scenario: Socio que usa libras
- **WHEN** el socio usa libras y la serie tiene 100 kg
- **THEN** el encabezado dice "Peso (lb)" y la fila tiene "220,46"

### Requirement: Formato para planillas en español
El archivo SHALL estar en UTF-8 con BOM, usar `;` como separador y coma decimal. Un valor que tenga `;`, comillas o un salto de línea MUST ir entre comillas dobles, con las comillas internas duplicadas.

#### Scenario: Acentos
- **WHEN** el ejercicio se llama "Jalón al pecho en polea"
- **THEN** el archivo conserva el acento y empieza con el BOM de UTF-8

#### Scenario: Título con punto y coma
- **WHEN** el entrenamiento se llama `Pecho; "pesado"`
- **THEN** el valor va como `"Pecho; ""pesado"""`

### Requirement: Conexión y entrenamientos sin sincronizar
La exportación SHALL necesitar conexión. Sin conexión, la pantalla MUST avisarlo y no permitir exportar. Los entrenamientos terminados que todavía no se sincronizaron MUST entrar desde el teléfono, sin duplicarse con los del servidor, y la pantalla MUST avisar cuántos son. Un entrenamiento borrado en el teléfono MUST NOT entrar aunque el servidor todavía lo tenga.

#### Scenario: Sin conexión
- **WHEN** el socio abre la exportación sin conexión
- **THEN** ve un aviso y el botón de exportar está desactivado

#### Scenario: Pendiente de sincronizar
- **WHEN** el socio tiene un entrenamiento terminado sin sincronizar
- **THEN** la pantalla avisa que hay 1 entrenamiento sin sincronizar y sus series están en el archivo

### Requirement: Compartir el archivo
Al exportar, la app SHALL generar el archivo en el teléfono, con nombre `historial-AAAA-MM-DD.csv`, y abrir la hoja de compartir del sistema. Si el socio no tiene entrenamientos, la pantalla MUST decirlo y no permitir exportar.

#### Scenario: Exportar
- **WHEN** el socio toca "Exportar CSV"
- **THEN** se abre la hoja de compartir con el archivo del día

#### Scenario: Sin entrenamientos
- **WHEN** el socio todavía no terminó ningún entrenamiento en la cadena
- **THEN** la pantalla dice que no hay nada para exportar y el botón está desactivado
