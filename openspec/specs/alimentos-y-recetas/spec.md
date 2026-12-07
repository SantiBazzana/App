# alimentos-y-recetas Specification

## Purpose

Define el catálogo global de alimentos, los alimentos, porciones y recetas personales del socio, las comidas guardadas y la búsqueda indexada, con qué puede usar cada socio (C-20).

## Requirements

### Requirement: Catálogo global de alimentos
El sistema SHALL guardar alimentos globales con valores por 100 g (kcal, proteínas, carbohidratos y grasas obligatorios; fibra, azúcares y sodio opcionales), nombre, marca, categoría, fuente (ARGENFOODS, USDA, Open Food Facts o plataforma), referencia en la fuente, código de barras y una marca de verificado. Cualquier usuario con sesión SHALL poder leerlos; solo el superadmin SHALL poder crearlos, editarlos, verificarlos o darlos de baja. Un anónimo MUST NOT leerlos.

#### Scenario: Socio lee el catálogo
- **WHEN** un socio con sesión consulta los alimentos globales
- **THEN** los ve, aunque no haya otorgado el consentimiento de registro nutricional

#### Scenario: Admin intenta crear un alimento global
- **WHEN** un admin de sede intenta crear o editar un alimento global
- **THEN** la base lo rechaza

#### Scenario: Superadmin verifica un alimento
- **WHEN** el superadmin marca un alimento global como verificado
- **THEN** el cambio se guarda

### Requirement: Importación idempotente por fuente
El sistema SHALL impedir dos alimentos con la misma fuente y la misma referencia en la fuente. El código de barras MAY repetirse entre fuentes.

#### Scenario: Misma referencia dos veces
- **WHEN** se intenta guardar un segundo alimento USDA con una referencia que ya existe
- **THEN** la base lo rechaza por duplicado

### Requirement: Valores nutricionales válidos
El sistema SHALL rechazar un alimento con kcal por 100 g fuera de 0–900, con proteínas, carbohidratos, grasas, fibra o azúcares por 100 g fuera de 0–100, con sodio fuera de 0–100 000 mg, con nombre vacío o de más de 120 caracteres, o con un código de barras que no tenga entre 8 y 14 dígitos.

#### Scenario: Grasas imposibles
- **WHEN** se intenta guardar un alimento con 120 g de grasas por 100 g
- **THEN** la base lo rechaza

### Requirement: Alimentos personales
El sistema SHALL permitir que un socio cree alimentos personales en la cadena de su app, con fuente "usuario" y sin verificar. Solo su dueño SHALL poder verlos, editarlos y darlos de baja, con las mismas condiciones que el resto de sus datos de nutrición. Darlos de baja MUST NOT borrar la fila, para no romper recetas ni el historial.

#### Scenario: Otro socio no ve el alimento personal
- **WHEN** otro socio de la misma cadena consulta los alimentos
- **THEN** no ve el alimento personal del primero

#### Scenario: Socio intenta verificar su alimento
- **WHEN** un socio intenta marcar su alimento personal como verificado
- **THEN** la base lo rechaza

### Requirement: Porciones caseras
El sistema SHALL guardar porciones caseras de un alimento (por ejemplo, unidad, rodaja, cucharada, taza, plato o presa) con sus gramos, mayores a 0 y hasta 5 000, sin repetir el nombre en el mismo alimento. Las porciones SHALL tener los mismos permisos de lectura y escritura que su alimento.

#### Scenario: Porción de un alimento global
- **WHEN** un socio intenta agregar una porción a un alimento global
- **THEN** la base lo rechaza

### Requirement: Recetas con totales por porción
El sistema SHALL guardar recetas del socio con ingredientes en gramos (hasta 50) y una cantidad de porciones de 1 a 100. La base SHALL mantener los gramos y los valores por porción como la suma de los ingredientes dividida por las porciones, redondeada a un decimal, cada vez que cambian los ingredientes o las porciones.

#### Scenario: Receta en cuatro porciones
- **WHEN** un socio guarda una receta de 4 porciones con 400 g de un alimento de 100 kcal por 100 g y 200 g de otro de 50 kcal por 100 g
- **THEN** cada porción tiene 150 g y 125 kcal

#### Scenario: Cambia la cantidad de porciones
- **WHEN** el socio cambia esa receta a 5 porciones
- **THEN** cada porción pasa a tener 120 g y 100 kcal

### Requirement: Solo alimentos y recetas permitidos
El sistema SHALL permitir usar en un ingrediente, un ítem o una comida guardada solo alimentos globales o alimentos personales del mismo socio en la misma cadena, no dados de baja; y en un ítem o comida guardada, solo recetas del mismo socio en la misma cadena.

#### Scenario: Alimento personal ajeno
- **WHEN** un socio intenta usar en su receta el alimento personal de otro socio
- **THEN** la base lo rechaza

### Requirement: Comidas guardadas
El sistema SHALL guardar comidas del socio con nombre y una lista de 1 a 50 ítems, cada uno con un alimento y sus gramos, un alimento con porción y cantidad, o una receta y su cantidad de porciones. La base SHALL rechazar una lista con otra forma o con valores fuera de rango.

#### Scenario: Comida guardada sin ítems
- **WHEN** un socio intenta guardar una comida con la lista de ítems vacía
- **THEN** la base la rechaza

### Requirement: Búsqueda indexada
El sistema SHALL indexar el nombre de los alimentos sin acentos ni mayúsculas para búsquedas por parecido, y el código de barras para búsquedas exactas.

#### Scenario: Índices disponibles
- **WHEN** se inspecciona la tabla de alimentos
- **THEN** tiene un índice trigram sobre el nombre normalizado y un índice por código de barras

### Requirement: Sinónimos de los alimentos
Cada alimento SHALL poder guardar hasta 10 sinónimos de su nombre, de 1 a 60 caracteres cada uno, para encontrarlo con cualquiera de sus nombres (por ejemplo, "palta" y "aguacate"). La base MUST rechazar un sinónimo vacío o una lista de más de 10.

#### Scenario: Alimento con sinónimo
- **WHEN** se guarda "Palta" con el sinónimo "aguacate"
- **THEN** el alimento queda con ese sinónimo

#### Scenario: Demasiados sinónimos
- **WHEN** se intenta guardar un alimento con 11 sinónimos
- **THEN** la base lo rechaza

### Requirement: Búsqueda de alimentos para el socio
El sistema SHALL devolver, para un texto de 2 a 60 caracteres, los alimentos globales no dados de baja y los alimentos personales del propio socio en su cadena cuyo nombre o sinónimo coincida sin importar acentos ni mayúsculas, ordenados primero por los que empiezan con el texto y después por similitud. MUST NOT devolver alimentos personales de otros socios.

#### Scenario: Sin acentos
- **WHEN** un socio busca "noquis"
- **THEN** obtiene los alimentos cuyo nombre contiene "ñoquis"

#### Scenario: Alimento dado de baja
- **WHEN** el superadmin dio de baja un alimento global y un socio lo busca
- **THEN** no aparece

#### Scenario: Personal ajeno
- **WHEN** un socio busca el nombre de un alimento personal de otro socio
- **THEN** no aparece
