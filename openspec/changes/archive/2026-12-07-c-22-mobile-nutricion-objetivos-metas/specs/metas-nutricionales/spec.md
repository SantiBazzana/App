## ADDED Requirements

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
