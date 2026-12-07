# objetivos-nutricionales-en-la-app Specification

## Purpose

Define lo que el socio hace en la app con sus objetivos de nutrición:
- el cuestionario inicial y los datos que toma del perfil;
- el resultado editable y las metas por tipo de día;
- la protección de menores al elegir el objetivo;
- la meta de hoy en la pestaña Nutrición, y cómo se guardan.

## Requirements

### Requirement: Acceso a configurar los objetivos
Con el consentimiento de registro nutricional vigente, la pestaña Nutrición SHALL habilitar "Configurar mis objetivos" y abrir el cuestionario inicial. Sin consentimiento, MUST seguir mostrando el pedido de consentimiento, o el bloqueo para menores sin autorización del tutor.

#### Scenario: Socio con consentimiento y sin metas
- **GIVEN** un socio con el consentimiento de registro nutricional vigente y sin metas guardadas
- **WHEN** toca "Configurar mis objetivos"
- **THEN** se abre el cuestionario inicial

#### Scenario: Socio sin consentimiento
- **GIVEN** un socio adulto sin el consentimiento de registro nutricional
- **WHEN** abre Nutrición
- **THEN** ve el pedido de consentimiento y no el cuestionario

### Requirement: Cuestionario inicial
El cuestionario SHALL pedir sexo (femenino, masculino u otro / prefiero no decirlo), fecha de nacimiento, altura en cm, peso, nivel de actividad (cinco niveles) y objetivo (bajar grasa, mantener o ganar músculo). No SHALL avanzar con un dato faltante o fuera de rango.

#### Scenario: Altura fuera de rango
- **WHEN** el socio ingresa una altura de 90 cm
- **THEN** el cuestionario no avanza y muestra el rango permitido junto al campo

#### Scenario: Cuestionario completo
- **WHEN** el socio completa todos los datos válidos
- **THEN** ve sus metas calculadas

### Requirement: Datos tomados del perfil
El cuestionario SHALL completar de antemano el sexo, la fecha de nacimiento y la altura del perfil del socio en la cadena de la app. Si el socio cambia el sexo o la altura, el cambio SHALL guardarse en ese perfil al guardar las metas. La fecha de nacimiento ya cargada MUST mostrarse sin permitir cambiarla desde el cuestionario.

#### Scenario: Perfil con datos
- **GIVEN** un socio con sexo, fecha de nacimiento y altura cargados en su perfil de la cadena
- **WHEN** abre el cuestionario
- **THEN** esos datos aparecen cargados y la fecha de nacimiento no se puede editar

#### Scenario: Perfil sin fecha de nacimiento
- **GIVEN** un socio sin fecha de nacimiento en su perfil de la cadena
- **WHEN** abre el cuestionario
- **THEN** la fecha de nacimiento se pide como dato obligatorio

#### Scenario: Cambio de altura
- **WHEN** el socio cambia su altura en el cuestionario y guarda sus metas
- **THEN** su perfil de esa cadena queda con la altura nueva y el de otra cadena no cambia

### Requirement: Peso en la unidad del socio
El peso SHALL ingresarse en la unidad de peso de preferencia del socio y guardarse en kilos. Al volver al cuestionario, SHALL mostrarse en esa misma unidad.

#### Scenario: Socio que usa libras
- **GIVEN** un socio con la unidad de peso en libras
- **WHEN** ingresa 176 lb y guarda sus metas
- **THEN** el cálculo usa 79,8 kg y el peso guardado está en kilos

### Requirement: Objetivo bajar grasa para menores
Si la edad del socio a la fecha de hoy es menor de 18 años, la opción "Bajar grasa" MUST mostrarse deshabilitada, con el motivo de que solo la puede habilitar un profesional de la salud. La autorización del tutor no la habilita. Si el guardado se rechaza por esta regla, la app SHALL mostrar el mismo motivo.

#### Scenario: Menor en el paso del objetivo
- **GIVEN** un socio de 16 años con autorización del tutor y consentimiento vigente
- **WHEN** llega al paso del objetivo
- **THEN** "Bajar grasa" está deshabilitado con el motivo, y puede elegir "Mantener" o "Ganar músculo"

#### Scenario: Adulto en el paso del objetivo
- **GIVEN** un socio de 30 años
- **WHEN** llega al paso del objetivo
- **THEN** puede elegir cualquiera de los tres objetivos

### Requirement: Resultado editable
Con el cuestionario completo, la app SHALL mostrar la meta diaria de kcal y los gramos de proteínas, carbohidratos y grasas calculados. El socio SHALL poder cambiar cada valor, cargar una meta de agua opcional en ml y volver a los valores calculados.

#### Scenario: Resultado calculado
- **GIVEN** una mujer de 60 kg, 165 cm, 25 años, actividad ligera y objetivo mantener
- **WHEN** termina el cuestionario
- **THEN** ve 1850 kcal, 108 g de proteínas, 240 g de carbohidratos y 51 g de grasas

#### Scenario: Volver a los valores calculados
- **GIVEN** un socio que cambió las kcal a mano
- **WHEN** toca "Restablecer los valores calculados"
- **THEN** vuelven los valores del cálculo

### Requirement: Límites de los valores editados
La app MUST rechazar, antes de guardar, kcal fuera de 500 a 10 000, macros fuera de 0 a 1 000 g y agua fuera de 0 a 10 000 ml, indicando el rango junto al campo.

#### Scenario: Kcal demasiado bajas
- **WHEN** el socio escribe 300 kcal e intenta guardar
- **THEN** no se guarda y el campo indica el mínimo de 500 kcal

### Requirement: Aviso de macros que no suman
Mientras edita, la app SHALL mostrar cuántas kcal suman los macros. Si esa suma difiere en más del 5 % de la meta de kcal, SHALL mostrar un aviso con las dos cifras. El aviso MUST NOT impedir el guardado.

#### Scenario: Diferencia grande
- **GIVEN** una meta de 2000 kcal
- **WHEN** el socio carga 150 g de proteínas, 150 g de carbohidratos y 50 g de grasas (1650 kcal)
- **THEN** ve el aviso de que sus macros suman 1650 kcal y su meta es 2000 kcal, y puede guardar igual

#### Scenario: Diferencia chica
- **GIVEN** una meta de 2000 kcal
- **WHEN** los macros suman 1960 kcal
- **THEN** no aparece el aviso

### Requirement: Metas distintas para días de entreno y de descanso
Por defecto, el socio SHALL tener una sola meta para todos los días. Con la opción de metas distintas, SHALL definir una meta para días de entrenamiento y otra para días de descanso, que arrancan con los mismos valores calculados y se editan por separado.

#### Scenario: Activar metas distintas
- **WHEN** el socio prende "Metas distintas para días de entreno y de descanso"
- **THEN** ve dos metas, "Días de entreno" y "Días de descanso", con los mismos valores para editar

#### Scenario: Volver a una sola meta
- **GIVEN** un socio con metas distintas guardadas
- **WHEN** apaga la opción y guarda
- **THEN** desde hoy tiene una sola meta para todos los días

### Requirement: Guardado de las metas
"Guardar" SHALL guardar juntos las metas y los datos de perfil del cuestionario; si algo falla, no SHALL quedar nada a medias. Sin conexión, la app MUST avisar que hace falta conexión y conservar lo cargado.

#### Scenario: Guardado con conexión
- **WHEN** el socio guarda sus metas con conexión
- **THEN** vuelve a Nutrición y ve sus metas de hoy

#### Scenario: Sin conexión
- **GIVEN** un socio sin conexión que completó el cuestionario
- **WHEN** toca "Guardar"
- **THEN** ve que necesita conexión para guardar y los valores cargados siguen en pantalla

### Requirement: Metas de hoy en Nutrición
Con metas guardadas, la pestaña Nutrición SHALL mostrar la meta vigente de hoy: kcal, proteínas, carbohidratos, grasas y agua si está cargada. Con metas distintas, SHALL indicar si hoy es día de entreno o de descanso. SHALL ofrecer "Editar metas", que abre las metas guardadas para cambiarlas o recalcularlas.

#### Scenario: Hoy con entrenamiento
- **GIVEN** un socio con metas distintas que hoy guardó un entrenamiento, aunque esté pendiente de sincronizar
- **WHEN** abre Nutrición
- **THEN** ve "Día de entreno" y la meta de días de entreno

#### Scenario: Hoy sin entrenamiento
- **GIVEN** un socio con metas distintas que hoy no registró entrenamientos
- **WHEN** abre Nutrición
- **THEN** ve "Día de descanso" y la meta de días de descanso

#### Scenario: Una sola meta
- **GIVEN** un socio con una sola meta para todos los días
- **WHEN** abre Nutrición
- **THEN** ve esa meta sin indicación de tipo de día

### Requirement: Aviso de valores orientativos
Junto a las metas calculadas, la app SHALL avisar que el cálculo usa valores de referencia pendientes de validar con un nutricionista, y que si el socio tiene uno, siga sus indicaciones.

#### Scenario: Ver el resultado
- **WHEN** el socio ve sus metas calculadas
- **THEN** ve el aviso de valores orientativos
