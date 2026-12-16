# registro-nutricional Specification

## Purpose

Define el registro de comidas con el snapshot de valores, el registro de agua y quién puede ver y escribir los datos de nutrición: solo su titular, en su cadena y con el consentimiento de registro nutricional vigente (C-20, RN-GI-04).

## Requirements

### Requirement: Datos de nutrición solo del titular, en su cadena y con consentimiento
El sistema SHALL mostrar las metas, alimentos personales, recetas, comidas guardadas, registros de comida, sus ítems y el registro de agua solo a su titular, mientras tenga membresía de socio activa en la cadena de esos datos y el consentimiento "registro nutricional" vigente en esa cadena. El titular SHALL poder escribirlos con esas mismas condiciones y la cadena activa.

#### Scenario: Socio con consentimiento
- **WHEN** un socio con consentimiento vigente registra una comida en su cadena
- **THEN** se guarda y la puede leer

#### Scenario: Socio sin consentimiento
- **WHEN** un socio que nunca otorgó el consentimiento intenta registrar una comida
- **THEN** la base lo rechaza

#### Scenario: Socio de dos cadenas
- **WHEN** un socio con membresía en dos cadenas otorgó el consentimiento solo en una
- **THEN** ve y escribe datos de nutrición solo en esa cadena

#### Scenario: Cadena suspendida
- **WHEN** la cadena está suspendida
- **THEN** el socio puede leer sus datos de nutrición pero no escribirlos

#### Scenario: Socio dado de baja
- **WHEN** la membresía del socio en la cadena está dada de baja
- **THEN** no puede leer ni escribir sus datos de nutrición de esa cadena

### Requirement: Retiro del consentimiento
El sistema SHALL cortar la lectura y la escritura de los datos de nutrición en la consulta siguiente al retiro del consentimiento "registro nutricional", sin borrarlos. Volver a otorgarlo SHALL devolver el acceso a los mismos datos.

#### Scenario: Retira y vuelve a otorgar
- **WHEN** un socio con comidas registradas retira el consentimiento
- **THEN** la consulta siguiente no le devuelve ninguna comida y no puede registrar otra
- **WHEN** lo vuelve a otorgar
- **THEN** vuelve a ver las mismas comidas

### Requirement: Nadie más lee datos de nutrición
El sistema MUST NOT devolver ni dejar escribir datos personales de nutrición de un socio a otro socio, a un socio de otra cadena, al entrenador (aunque el socio le comparta sus entrenamientos), al admin de sede, al jefe de administradores, al superadmin, a un nutricionista que el socio no eligió ni a un pedido anónimo. Las métricas del panel MUST NOT exponer datos de alimentación por socio.

#### Scenario: Admin del gimnasio
- **WHEN** el admin de sede o el jefe de administradores consultan registros de comida o sus ítems
- **THEN** no reciben ninguna fila

#### Scenario: Superadmin
- **WHEN** el superadmin consulta registros de comida, metas o recetas de un socio
- **THEN** no recibe ninguna fila

#### Scenario: Entrenador con datos compartidos
- **WHEN** un entrenador con el consentimiento "compartir entrenador" del socio consulta sus comidas
- **THEN** no recibe ninguna fila

### Requirement: Titular y cadena no se cambian
El sistema SHALL fijar el titular y la cadena de un dato de nutrición al crearlo y MUST NOT permitir cambiarlos después.

#### Scenario: Mover una comida a otra cadena
- **WHEN** un socio intenta cambiar la cadena de un registro de comida
- **THEN** la base lo rechaza

### Requirement: Registro de comidas
El sistema SHALL guardar cada comida con la fecha local del socio, el momento (desayuno, almuerzo, merienda, cena o colación, con un nombre propio opcional de hasta 40 caracteres), la hora local opcional y una nota de hasta 500 caracteres, además del momento real de la carga en UTC. La fecha local SHALL estar entre el 1 de enero de 2000 y el día siguiente a hoy. Borrar una comida SHALL marcarla como borrada sin eliminar la fila.

#### Scenario: Comida en el futuro
- **WHEN** un socio intenta registrar una comida para dentro de una semana
- **THEN** la base la rechaza

#### Scenario: Comida copiada a un día pasado
- **WHEN** un socio copia una comida a la fecha de hace un mes
- **THEN** se guarda

### Requirement: Snapshot de valores al guardar
El sistema SHALL calcular en la base, al guardar un ítem con alimento o receta, los gramos, el nombre y los valores de kcal, proteínas, carbohidratos y grasas, y congelarlos en el ítem. La base MUST ignorar los valores que mande el teléfono en esos casos. Corregir después el alimento o la receta MUST NOT cambiar los ítems ya guardados.

#### Scenario: Ítem por gramos
- **WHEN** un socio guarda 150 g de un alimento de 200 kcal por 100 g, mandando 999 kcal
- **THEN** el ítem queda con 150 g y 300 kcal

#### Scenario: Ítem por porción casera
- **WHEN** un socio guarda 2 porciones "unidad" de 50 g de un alimento de 100 kcal por 100 g
- **THEN** el ítem queda con 100 g y 100 kcal

#### Scenario: Se corrige el alimento
- **WHEN** el superadmin corrige las kcal de un alimento global que ya figura en comidas guardadas
- **THEN** los ítems ya guardados conservan sus valores

### Requirement: Carga rápida sin detalle
El sistema SHALL permitir un ítem sin alimento ni receta, con nombre y kcal obligatorios y macros opcionales (0 si faltan), para la carga rápida de calorías. Un socio MUST NOT poder crear ítems de origen "IA" directamente: solo se crean al confirmar una foto propia con análisis terminado.

#### Scenario: Carga rápida
- **WHEN** un socio guarda un ítem de carga rápida "Alfajor" con 250 kcal
- **THEN** se guarda con 250 kcal y macros en 0

#### Scenario: Ítem de IA desde el teléfono
- **WHEN** un socio intenta guardar un ítem con origen "IA" sin pasar por la confirmación de una foto
- **THEN** la base lo rechaza

### Requirement: Registro de agua
El sistema SHALL guardar tomas de agua del socio con fecha local y mililitros entre 1 y 5 000.

#### Scenario: Toma inválida
- **WHEN** un socio intenta registrar 0 ml
- **THEN** la base lo rechaza

### Requirement: Agregar a una comida del día
El sistema SHALL agregar un ítem a la comida de un día y momento del socio, creándola si no existe, en una sola operación, de modo que no queden dos comidas no borradas para el mismo día y momento. El ítem SHALL poder ser un alimento con porción o gramos, una receta propia con su cantidad de porciones, o una carga rápida. Rige el mismo permiso que el resto de sus datos de nutrición.

#### Scenario: Primera comida del momento
- **WHEN** un socio agrega un ítem al almuerzo de hoy sin haber registrado almuerzo
- **THEN** se crea el almuerzo de hoy con ese ítem

#### Scenario: Comida existente
- **WHEN** agrega un segundo ítem al mismo almuerzo
- **THEN** queda en la misma comida, sin crear otra

#### Scenario: Sin consentimiento
- **WHEN** un socio sin el consentimiento de registro nutricional intenta agregar un ítem
- **THEN** la base lo rechaza

#### Scenario: Receta por porciones
- **WHEN** un socio agrega 1,5 porciones de su receta de 250 kcal por porción
- **THEN** el ítem queda con 375 kcal y el nombre de la receta

#### Scenario: Receta ajena
- **WHEN** un socio intenta agregar la receta de otro socio
- **THEN** la base lo rechaza

### Requirement: Alimentos recientes del socio
El sistema SHALL devolver los alimentos que el socio usó en sus comidas no borradas de su cadena, ordenados por el último uso y sin repetir, con la porción, la cantidad o los gramos de esa última vez.

#### Scenario: Último uso
- **GIVEN** un socio que registró "Banana" el lunes con 1 unidad y el miércoles con 2
- **WHEN** pide sus recientes
- **THEN** "Banana" aparece una vez, con 2 unidades

### Requirement: Lectura acotada del nutricionista elegido
El nutricionista que el socio eligió SHALL leer el registro de comidas y las metas solo con las operaciones de `nutricionista-de-cadena`, y MUST NOT leer las tablas directo ni escribir en el registro de comidas.

#### Scenario: Nutricionista elegida consulta la tabla
- **WHEN** la nutricionista elegida consulta directo los registros de comida
- **THEN** no recibe ninguna fila
