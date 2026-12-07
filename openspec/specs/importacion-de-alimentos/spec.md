# importacion-de-alimentos Specification

## Purpose

Define cómo entran los alimentos globales al catálogo: una lista elegida de USDA FoodData Central con nombres en español rioplatense, comidas típicas argentinas calculadas desde recetas publicadas, la carga idempotente que solo hace la service role sin tocar lo que decidió el superadmin ni borrar porciones, y la validación de los datos antes de cargar (C-21).

## Requirements

### Requirement: Catálogo de USDA elegido y en español
El catálogo global SHALL incluir entre 400 y 600 alimentos comunes tomados de USDA FoodData Central, cada uno con nombre en español rioplatense, categoría, sinónimos, porciones caseras con sus gramos, `fuente = usda` y su `fdc_id` como referencia. Los valores por 100 g MUST salir de las descargas oficiales de USDA, no tipeados a mano.

#### Scenario: Alimento con nombre propio y referencia
- **WHEN** se carga el catálogo de USDA
- **THEN** "Arroz blanco cocido" queda con fuente USDA, su `fdc_id` como referencia, sus valores por 100 g y porciones como "taza" y "plato"

#### Scenario: Categorías cubiertas
- **WHEN** se revisa el catálogo de USDA cargado
- **THEN** todas las categorías de alimento salvo "suplementos" tienen al menos un alimento

### Requirement: Comidas típicas calculadas desde su receta
El catálogo global SHALL incluir entre 40 y 60 comidas típicas argentinas con `fuente = plataforma` y referencia `plato:<clave>`. Sus valores por 100 g MUST calcularse desde los ingredientes de la lista de USDA y el peso final cocido del plato, con la misma función de recetas del dominio compartido.

#### Scenario: Receta citada
- **WHEN** se revisa un plato del catálogo
- **THEN** tiene el enlace a la receta publicada de la que salen sus ingredientes y cantidades y la fecha en que se consultó, sin copiar el texto de la receta

#### Scenario: Merma de cocción
- **GIVEN** un plato cuyos ingredientes crudos suman 500 g y pesa 400 g cocido
- **WHEN** se calculan sus valores
- **THEN** cada valor por 100 g es el total de nutrientes de los ingredientes dividido por 400 y multiplicado por 100

#### Scenario: Ingrediente inexistente
- **WHEN** un plato usa un ingrediente que no está en la lista de USDA
- **THEN** la validación del catálogo falla y nombra el plato y el ingrediente

### Requirement: Carga idempotente
Importar dos veces la misma fuente MUST NOT crear alimentos ni porciones duplicados. Una carga nueva SHALL actualizar nombre, categoría, sinónimos y valores de los alimentos que ya existen con la misma fuente y referencia, y SHALL agregar o actualizar sus porciones por nombre sin acentos.

#### Scenario: Segunda carga sin cambios
- **WHEN** se importa el catálogo de USDA dos veces seguidas
- **THEN** la cantidad de alimentos y de porciones es la misma después de la segunda carga, y el resumen informa cero insertados

#### Scenario: Valor corregido
- **GIVEN** un alimento ya cargado
- **WHEN** se corrige su valor de proteínas en la fuente y se vuelve a importar
- **THEN** el alimento queda con el valor nuevo y los ítems de comidas ya registrados conservan sus valores (snapshot de C-20)

### Requirement: La carga respeta al superadmin y al historial
Una carga MUST NOT cambiar si un alimento está verificado ni darlo de alta si el superadmin lo dio de baja, y MUST NOT borrar porciones, aunque ya no estén en la fuente.

#### Scenario: Alimento dado de baja
- **GIVEN** un alimento de USDA que el superadmin dio de baja
- **WHEN** se vuelve a importar USDA
- **THEN** el alimento sigue dado de baja

#### Scenario: Porción quitada de la fuente
- **GIVEN** una porción que ya está en la base y que un socio usó en su registro
- **WHEN** se importa una versión de la fuente sin esa porción
- **THEN** la porción sigue existiendo y el resumen la informa como ya no presente en la fuente

### Requirement: Solo el importador carga alimentos globales en lote
La función de carga en lote SHALL poder ejecutarla solo la service role. Un usuario con sesión, incluido el superadmin, o un anónimo MUST NOT poder llamarla. Solo MUST aceptar las fuentes USDA y plataforma, siempre con referencia en la fuente.

#### Scenario: Socio llama a la carga
- **WHEN** un socio con sesión llama a la función de carga en lote
- **THEN** la base la rechaza por falta de permiso

#### Scenario: Fuente no permitida
- **WHEN** el importador intenta cargar un alimento con fuente "usuario" o sin referencia
- **THEN** la base rechaza la carga completa

### Requirement: Datos válidos y coherentes antes de cargar
Cada alimento a importar SHALL cumplir los rangos del catálogo, tener nombre de 1 a 120 caracteres, porciones con gramos mayores a 0 y sin nombres repetidos sin acentos. La diferencia entre las kcal y las calculadas con sus macros (RN-AL-04) MUST ser de hasta el 15 %, salvo los alimentos listados como excepción con su motivo.

#### Scenario: Macros incoherentes
- **WHEN** un alimento de la lista tiene kcal que difieren más del 15 % de las calculadas con sus macros y no está en las excepciones
- **THEN** la validación del catálogo falla y lo nombra

#### Scenario: Porción sin gramos
- **WHEN** una porción tiene 0 gramos
- **THEN** la validación rechaza el alimento antes de llamar a la base
