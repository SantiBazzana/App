# metas-nutricionales Specification

## Purpose
Define cómo se calcula la meta diaria de calorías y el reparto inicial de macronutrientes a partir del perfil del socio, con los parámetros por defecto del producto y la protección para menores de edad.

## Requirements

### Requirement: Edad a partir de la fecha de nacimiento
El sistema SHALL calcular la edad en años cumplidos a una fecha de referencia dada, a partir de la fecha de nacimiento.

#### Scenario: Cumpleaños todavía no cumplido
- **WHEN** se calcula la edad de alguien nacido el 1 de diciembre de 2008 al 30 de noviembre de 2026
- **THEN** el resultado es 17

#### Scenario: Cumpleaños el mismo día
- **WHEN** se calcula la edad de alguien nacido el 30 de noviembre de 2008 al 30 de noviembre de 2026
- **THEN** el resultado es 18

### Requirement: Metabolismo basal con Mifflin-St Jeor
El sistema SHALL calcular el metabolismo basal como 10 × kg + 6,25 × cm − 5 × edad + constante, donde la constante es +5 para sexo masculino, −161 para femenino y −78 (promedio de ambas) para "otro" o "prefiero no decirlo".

#### Scenario: Masculino
- **WHEN** se calcula el basal de un hombre de 80 kg, 180 cm y 30 años
- **THEN** el resultado es 1780 kcal

#### Scenario: Femenino
- **WHEN** se calcula el basal de una mujer de 80 kg, 180 cm y 30 años
- **THEN** el resultado es 1614 kcal

#### Scenario: Otro o no informado
- **WHEN** se calcula el basal de una persona de sexo "otro" de 80 kg, 180 cm y 30 años
- **THEN** el resultado es 1697 kcal

### Requirement: Meta calórica diaria
El sistema SHALL calcular la meta diaria como basal × factor de actividad × ajuste por objetivo, redondeada al entero más cercano. Factores: sedentario 1,2; ligero 1,375; moderado 1,55; intenso 1,725; muy intenso 1,9. Ajustes por defecto: bajar grasa 0,8; mantener 1; ganar músculo 1,1.

#### Scenario: Mantener con actividad moderada
- **WHEN** se calcula la meta de un hombre de 80 kg, 180 cm, 30 años, actividad moderada y objetivo mantener
- **THEN** el resultado es 2759 kcal

#### Scenario: Bajar grasa
- **WHEN** se calcula la meta del mismo perfil con objetivo bajar grasa
- **THEN** el resultado es 2207 kcal

#### Scenario: Ganar músculo
- **WHEN** se calcula la meta del mismo perfil con objetivo ganar músculo
- **THEN** el resultado es 3035 kcal

### Requirement: Reparto inicial de macros
El sistema SHALL repartir la meta en: proteínas = factor × kg (1,8 g/kg; 2,0 g/kg si el objetivo es bajar grasa), redondeado a gramos; grasas = 25 % de las kcal ÷ 9, redondeado; carbohidratos = (kcal − proteínas × 4 − grasas × 9) ÷ 4, redondeado y nunca negativo.

#### Scenario: Reparto estándar
- **GIVEN** una mujer de 60 kg, 165 cm, 25 años, actividad ligera y objetivo mantener
- **WHEN** se calculan sus metas
- **THEN** el resultado es 1850 kcal, 108 g de proteínas, 51 g de grasas y 240 g de carbohidratos

#### Scenario: Proteína al bajar grasa
- **GIVEN** un hombre de 80 kg con objetivo bajar grasa
- **WHEN** se calculan sus proteínas
- **THEN** el resultado es 160 g

#### Scenario: Carbohidratos nunca negativos
- **GIVEN** un perfil donde proteínas y grasas superan las kcal de la meta
- **WHEN** se calculan los carbohidratos
- **THEN** el resultado es 0 g

### Requirement: Parámetros nutricionales configurables
Los factores de actividad, los ajustes por objetivo, los gramos de proteína por kilo y el porcentaje de grasas SHALL estar definidos en un único lugar, con los valores de este spec como valores por defecto, para poder cambiarlos sin tocar la lógica de cálculo.

#### Scenario: Cambio de parámetros
- **GIVEN** parámetros con un ajuste de bajar grasa de 0,85 en lugar de 0,8
- **WHEN** se calcula la meta de bajar grasa del hombre de 80 kg, 180 cm, 30 años, actividad moderada
- **THEN** el resultado es 2345 kcal

### Requirement: Protección para menores de edad
El sistema MUST rechazar el cálculo con objetivo "bajar grasa" para un socio menor de 18 años, salvo que un profesional de la salud (nutricionista o médico) lo haya habilitado de forma explícita. La autorización del tutor no habilita el déficit. El rechazo SHALL devolver un código de error identificable, no una meta.

#### Scenario: Menor sin habilitación
- **GIVEN** un socio de 17 años sin habilitación de déficit de un profesional
- **WHEN** se piden metas con objetivo bajar grasa
- **THEN** el cálculo se rechaza con el código `DEFICIT_NO_HABILITADO_MENOR`

#### Scenario: Menor habilitado por un profesional
- **GIVEN** un socio de 17 años con el déficit habilitado por un profesional de la salud
- **WHEN** se piden metas con objetivo bajar grasa
- **THEN** se devuelve la meta calculada normalmente

#### Scenario: Menor con objetivo mantener
- **GIVEN** un socio de 16 años sin habilitación
- **WHEN** se piden metas con objetivo mantener
- **THEN** se devuelve la meta calculada normalmente

### Requirement: Metas guardadas por socio y cadena
El sistema SHALL guardar las metas del socio en la cadena de su app, con fecha de vigencia, tipo de día (entreno, descanso o todos), kcal entre 500 y 10 000, macros entre 0 y 1 000 g, agua opcional hasta 10 000 ml, objetivo obligatorio, origen y parámetros del cálculo. No SHALL haber dos metas del mismo socio, cadena y tipo de día con la misma vigencia.

#### Scenario: Meta duplicada
- **WHEN** un socio guarda una segunda meta de días de entreno con la misma fecha de vigencia
- **THEN** la base la rechaza

### Requirement: Origen de la meta en Fase 1
En Fase 1 el socio SHALL poder guardar metas de origen "calculada" o "manual", y MUST NOT guardar metas de origen "profesional".

#### Scenario: Origen profesional desde el teléfono
- **WHEN** un socio intenta guardar una meta con origen "profesional"
- **THEN** la base la rechaza

### Requirement: Déficit bloqueado para menores en la base
La base SHALL rechazar una meta con objetivo "bajar grasa" de una persona menor de 18 años según su fecha de nacimiento en esa cadena, al crearla y al modificarla, aunque tenga la autorización del tutor y el consentimiento de registro nutricional. Sin fecha de nacimiento en la cadena, SHALL rechazar también ese objetivo. En Fase 1 ninguna habilitación lo permite.

#### Scenario: Menor elige bajar grasa
- **WHEN** un socio de 16 años con autorización del tutor guarda una meta con objetivo "bajar grasa"
- **THEN** la base la rechaza

#### Scenario: Menor cambia su meta a bajar grasa
- **WHEN** un socio de 16 años cambia el objetivo de una meta existente a "bajar grasa"
- **THEN** la base lo rechaza

#### Scenario: Menor elige mantener
- **WHEN** un socio de 16 años guarda una meta con objetivo "mantener"
- **THEN** se guarda

#### Scenario: Adulto elige bajar grasa
- **WHEN** un socio de 30 años guarda una meta con objetivo "bajar grasa"
- **THEN** se guarda

### Requirement: Meta vigente de un día
La configuración vigente de una fecha SHALL ser la del día más reciente con metas guardadas que no sea posterior a esa fecha. Si es una meta para todos los días, se usa esa. Si es un par entreno/descanso, SHALL usarse la de entreno cuando ese día tiene al menos un entrenamiento registrado, y la de descanso cuando no. Sin metas hasta esa fecha, no hay meta vigente.

#### Scenario: Configuración más reciente
- **GIVEN** una meta para todos los días guardada el 1 de diciembre y un par entreno/descanso guardado el 5 de diciembre
- **WHEN** se pide la meta del 6 de diciembre de un día sin entrenamientos
- **THEN** el resultado es la meta de descanso del 5 de diciembre

#### Scenario: Fecha anterior al último cambio
- **GIVEN** la misma historia
- **WHEN** se pide la meta del 3 de diciembre
- **THEN** el resultado es la meta para todos los días del 1 de diciembre

#### Scenario: Día con entrenamiento
- **GIVEN** un par entreno/descanso vigente
- **WHEN** se pide la meta de un día con un entrenamiento registrado
- **THEN** el resultado es la meta de entreno

#### Scenario: Sin metas
- **WHEN** se pide la meta del 30 de noviembre y la primera meta es del 1 de diciembre
- **THEN** no hay meta vigente

### Requirement: Kcal que suman los macros
Las kcal que suman los macros SHALL calcularse como proteínas × 4 + carbohidratos × 4 + grasas × 9, redondeadas al entero.

#### Scenario: Suma de macros
- **WHEN** se suman 150 g de proteínas, 150 g de carbohidratos y 50 g de grasas
- **THEN** el resultado es 1650 kcal

### Requirement: Guardado de la configuración completa de un día
El sistema SHALL guardar en una sola operación la configuración del socio para una fecha (una meta para todos los días, o un par entreno/descanso) junto con los datos de perfil del cuestionario. Lo guardado para esa misma fecha SHALL reemplazarse; lo de fechas anteriores MUST NOT cambiar. Si algo se rechaza, MUST NOT quedar guardado nada.

#### Scenario: Dos guardados el mismo día
- **GIVEN** un socio que guardó una meta para todos los días hoy
- **WHEN** vuelve a guardar hoy un par entreno/descanso
- **THEN** hoy tiene solo el par y la meta de hoy anterior ya no existe

#### Scenario: Historial de días anteriores
- **GIVEN** un socio con una meta guardada ayer
- **WHEN** guarda una meta nueva hoy
- **THEN** la meta de ayer sigue igual

#### Scenario: Menor que intenta bajar grasa
- **GIVEN** un socio de 16 años
- **WHEN** guarda una configuración con objetivo bajar grasa y un cambio de altura
- **THEN** se rechaza con el código `OBJETIVO_NO_PERMITIDO_MENOR`, y ni la meta ni la altura cambian

#### Scenario: Sin consentimiento
- **GIVEN** un socio sin consentimiento de registro nutricional vigente
- **WHEN** intenta guardar su configuración
- **THEN** se rechaza y no se guarda nada

#### Scenario: Otra cadena
- **WHEN** un socio intenta guardar metas en una cadena donde no es socio
- **THEN** se rechaza y no se guarda nada

#### Scenario: Fecha de nacimiento ya cargada
- **GIVEN** un socio con fecha de nacimiento en su perfil de la cadena
- **WHEN** guarda su configuración con otra fecha de nacimiento
- **THEN** la fecha de nacimiento del perfil no cambia

#### Scenario: Origen profesional
- **WHEN** un socio guarda una configuración con origen "profesional"
- **THEN** se rechaza y no se guarda nada

### Requirement: Metas cargadas por un profesional
Una meta SHALL poder guardarse con origen «profesional» solo cuando la escribe un profesional con acceso vigente y `puede_editar_metas`, o el nutricionista de la cadena con vínculo vigente con ese socio, y la base MUST registrar su autoría. El socio MUST NOT poder guardar metas con ese origen, pero SHALL poder reemplazarlas por propias. Nadie más MUST poder tocarlas.

#### Scenario: Profesional sin permiso
- **GIVEN** un profesional con acceso de solo lectura
- **WHEN** guarda una meta
- **THEN** se rechaza y no cambia nada

#### Scenario: Socio finge origen profesional
- **WHEN** el socio intenta guardar una meta con origen «profesional»
- **THEN** se rechaza

#### Scenario: Acceso terminado u otra cadena
- **WHEN** un profesional o un nutricionista con el acceso terminado, o de otra cadena, guarda una meta
- **THEN** se rechaza y no cambia nada

#### Scenario: Nutricionista elegida
- **WHEN** la nutricionista elegida guarda 2.100 kcal para un socio adulto
- **THEN** la meta queda con origen «profesional» y su autoría

#### Scenario: Nutricionista que el socio no eligió
- **WHEN** otra nutricionista de la misma sede intenta guardar metas de ese socio
- **THEN** se rechaza con `SIN_PERMISO`

### Requirement: «Bajar grasa» en menores solo con aval de un profesional
Un socio menor de 18 años SHALL poder tener el objetivo «bajar grasa» únicamente mientras exista la habilitación cargada por un profesional de la salud con acceso vigente: un profesional externo con acceso vigente y `puede_editar_metas`, o el nutricionista de la cadena con el vínculo vigente. La autorización del tutor MUST NOT bastar. Sin fecha de nacimiento MUST seguir rechazándose.

#### Scenario: Con habilitación vigente
- **GIVEN** un menor con un profesional que habilitó el déficit
- **WHEN** guarda una meta con objetivo «bajar grasa»
- **THEN** se guarda

#### Scenario: Habilitación perdida
- **GIVEN** un menor cuyo acceso venció
- **WHEN** intenta guardar una meta nueva con «bajar grasa»
- **THEN** se rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`

#### Scenario: Habilitado por el nutricionista de la cadena
- **GIVEN** un menor cuyo nutricionista de la cadena habilitó el déficit
- **WHEN** el nutricionista guarda sus metas con objetivo «bajar grasa»
- **THEN** se guardan

#### Scenario: Vínculo terminado
- **GIVEN** un menor con el déficit habilitado por su nutricionista, que eligió a otro
- **WHEN** intenta guardar una meta nueva con «bajar grasa»
- **THEN** se rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`

### Requirement: El nutricionista de la cadena y «bajar grasa» en menores
En esta versión, el nutricionista de la cadena MUST NOT poder habilitar ni guardar «bajar grasa» para un menor de 18, salvo que un profesional externo ya lo haya habilitado.

#### Scenario: Menor sin habilitación
- **WHEN** la nutricionista elegida guarda «bajar grasa» para un menor
- **THEN** se rechaza con `OBJETIVO_NO_PERMITIDO_MENOR`
