# medidas-corporales Specification

## Purpose

TBD - created by archiving change c-34-medidas-corporales-fotos-progreso. Update Purpose after archive.

## Requirements

### Requirement: Medición por fecha
El socio SHALL poder cargar, en la cadena de la app, una medición por fecha con peso, % de grasa, cintura, cadera, brazo, pierna y los valores de sus zonas personalizadas, todos opcionales. Una medición MUST tener al menos un valor. Cargar otra medición en una fecha que ya tiene una MUST editar la existente.

#### Scenario: Medición parcial
- **GIVEN** una socia con el consentimiento de medidas corporales vigente
- **WHEN** carga para hoy solo peso 64,5 kg y cintura 72 cm
- **THEN** queda una medición de hoy con esos dos valores y el resto vacío

#### Scenario: Medición vacía
- **WHEN** un socio intenta guardar una medición sin ningún valor
- **THEN** se rechaza con `MEDIDA_VACIA`

#### Scenario: Misma fecha
- **GIVEN** un socio con una medición de hoy con peso 80 kg
- **WHEN** vuelve a cargar hoy peso 79,6 kg
- **THEN** la medición de hoy queda con 79,6 kg y no hay dos mediciones el mismo día

### Requirement: Rangos y fecha válidos
La base y la app MUST rechazar con `VALOR_FUERA_DE_RANGO` un peso fuera de 20–400 kg, un % de grasa fuera de 2–75, un perímetro fuera de 10–300 cm o un pliegue fuera de 1–80 mm, y con `FECHA_INVALIDA` una fecha futura o anterior al 2000-01-01.

#### Scenario: Pliegue imposible
- **WHEN** un socio carga 150 mm en un pliegue
- **THEN** se rechaza con `VALOR_FUERA_DE_RANGO`

#### Scenario: Fecha futura
- **WHEN** un socio carga una medición con fecha de mañana
- **THEN** se rechaza con `FECHA_INVALIDA`

### Requirement: Unidades
El peso MUST guardarse en kg, los perímetros en cm y los pliegues en mm. La app SHALL mostrar y pedir el peso en la unidad elegida por el socio (kg o lb) y convertir a kg antes de guardar.

#### Scenario: Socio que usa libras
- **GIVEN** un socio con la unidad en libras
- **WHEN** carga 176 lb
- **THEN** se guarda 79,83 kg y la app le muestra 176 lb

### Requirement: Zonas personalizadas
El socio SHALL poder agregar zonas propias con un nombre de 1 a 40 caracteres y un tipo, perímetro (cm) o pliegue (mm), que aparecen en sus próximas mediciones en esa cadena. El nombre MUST ser único por persona y cadena sin distinguir mayúsculas ni acentos, y distinto de las medidas fijas (`ZONA_DUPLICADA`). MUST haber como máximo 30 zonas activas (`DEMASIADAS_ZONAS`). Al agregar una zona, la app SHALL sugerir nombres comunes de pliegues y perímetros, y permitir escribir cualquier otro.

#### Scenario: Pliegue subescapular
- **WHEN** una socia agrega la zona «Subescapular» de tipo pliegue
- **THEN** la zona aparece en la carga de mediciones con unidad mm

#### Scenario: Nombre repetido
- **GIVEN** un socio con la zona «Abdomen»
- **WHEN** agrega «abdómen»
- **THEN** se rechaza con `ZONA_DUPLICADA`

#### Scenario: Zona con el nombre de una fija
- **WHEN** un socio agrega la zona «Cintura»
- **THEN** se rechaza con `ZONA_DUPLICADA`

### Requirement: Renombrar y archivar zonas
El socio SHALL poder renombrar una zona sin perder sus valores. Una zona con valores MUST archivarse en lugar de borrarse: deja de aparecer al cargar, y sus valores y su gráfico se conservan. Una zona sin valores SHALL borrarse.

#### Scenario: Archivar una zona usada
- **GIVEN** un socio con la zona «Muslo» y tres valores cargados
- **WHEN** la quita
- **THEN** no aparece en la próxima carga y su gráfico sigue mostrando los tres valores

### Requirement: Evolución
La app SHALL mostrar un gráfico por medida (peso por defecto, y las fijas y zonas que tengan al menos un valor, incluidas las archivadas) para el período elegido (3 meses, 6 meses, 1 año o todo), con un punto por medición y la variación entre la primera y la última del período, y debajo el historial de mediciones de la más reciente a la más vieja. Tocar una medición SHALL abrirla para editarla o borrarla.

#### Scenario: Peso en 3 meses
- **GIVEN** un socio con mediciones de peso de 82 kg hace 80 días y 78,5 kg hoy
- **WHEN** abre Medidas con el período de 3 meses
- **THEN** ve el gráfico de peso y una variación de −3,5 kg

#### Scenario: Sin mediciones
- **WHEN** un socio sin mediciones abre Medidas
- **THEN** ve un estado vacío con el botón «Cargar medición»

### Requirement: Solo el titular
Las mediciones, las zonas y sus valores MUST ser visibles y editables solo por su titular, con membresía de socio en esa cadena y el consentimiento `medidas_corporales` vigente; escribir MUST exigir además la cadena activa. Ningún entrenador, administrador, jefe de administradores, superadministrador ni otra persona MUST poder leerlos, y los datos de una cadena MUST NOT verse desde otra.

#### Scenario: Entrenador del socio
- **GIVEN** un socio que dio «compartir con el entrenador»
- **WHEN** su entrenador consulta `medida_corporal`
- **THEN** no obtiene ninguna fila

#### Scenario: Otra cadena
- **GIVEN** una persona socia de «Cadena Norte» y «Cadena Sur» con mediciones en «Cadena Norte»
- **WHEN** las pide desde la app de «Cadena Sur»
- **THEN** no obtiene ninguna fila

#### Scenario: Consentimiento retirado
- **GIVEN** un socio con mediciones que retira el consentimiento de medidas corporales
- **WHEN** vuelve a abrir Cuerpo
- **THEN** no ve sus mediciones, se le ofrece volver a activarlo, y al hacerlo las vuelve a ver

### Requirement: Solo con conexión
Cargar, editar y ver mediciones SHALL necesitar conexión. Sin conexión, la app MUST avisarlo y no permitir cargar.

#### Scenario: Modo avión
- **WHEN** un socio sin conexión abre Medidas
- **THEN** ve el aviso de que necesita conexión y el botón de carga desactivado
