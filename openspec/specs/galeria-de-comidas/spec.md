# galeria-de-comidas Specification

## Purpose

Permitir al socio repasar lo que comió en una grilla por día, con sus fotos, filtrar por fechas y por comida, y completar la hora y una nota de cada comida.

## Requirements

### Requirement: Grilla por día
La app SHALL mostrar las comidas del socio en su cadena agrupadas por día, del más nuevo al más viejo, y dentro de cada día en el orden de los momentos (desayuno, almuerzo, merienda, cena, colaciones). Cada comida MUST mostrar el momento, la hora si se conoce, los alimentos, las kcal y los gramos de proteínas, carbohidratos y grasas, sumados de sus ítems. Si tiene nota, MUST indicarlo. Las comidas borradas MUST NOT aparecer. Al llegar al final, la app MUST cargar más comidas hasta que no queden.

#### Scenario: Comidas de dos días
- **GIVEN** un socio que registró ayer una cena y hoy un desayuno y un almuerzo
- **WHEN** abre "Mis comidas"
- **THEN** ve primero hoy, con el desayuno y después el almuerzo, y luego ayer con la cena

#### Scenario: Totales de la comida
- **GIVEN** un almuerzo con "Milanesa de carne frita" de 461 kcal y "Puré de papas" de 180 kcal
- **WHEN** lo ve en la grilla
- **THEN** la comida muestra los dos alimentos y 641 kcal

#### Scenario: Comida sin foto
- **GIVEN** una merienda cargada a mano
- **WHEN** la ve en la grilla
- **THEN** aparece con un ícono en lugar de la foto y con el resto de sus datos

#### Scenario: Más comidas que una página
- **GIVEN** un socio con 45 comidas
- **WHEN** baja hasta el final de la grilla
- **THEN** ve las 45, sin repetidas y sin que un día quede partido en dos grupos

#### Scenario: Sin comidas
- **WHEN** abre la galería un socio que nunca registró una comida
- **THEN** ve que todavía no hay comidas y la acción de registrar una

### Requirement: Filtros por fechas y por comida
El socio SHALL poder filtrar por fechas (todas, últimos 7 días, últimos 30 días contando hoy, o un rango con las dos puntas incluidas) y por un momento. Los dos filtros MUST poder combinarse y MUST aplicarse a todas sus comidas, no solo a las ya cargadas en pantalla. El rango MUST NOT aceptar fechas inválidas, posteriores a hoy ni con el inicio después del final.

#### Scenario: Filtros combinados
- **GIVEN** un socio con almuerzos y cenas en noviembre y diciembre
- **WHEN** elige el rango 01/12/2026 a 14/12/2026 y "Cena"
- **THEN** ve solo las cenas de esos días, incluidas las del 1 y del 14

#### Scenario: Sin resultados
- **WHEN** ninguna comida cumple los filtros
- **THEN** ve que no hay comidas con esos filtros y la acción de quitarlos

#### Scenario: Rango al revés
- **WHEN** carga "desde" 10/12/2026 y "hasta" 01/12/2026
- **THEN** ve el error y no puede aplicar el rango

### Requirement: Hora de la comida
La hora mostrada SHALL ser la que cargó el socio. Si no cargó ninguna, MUST ser la hora en que registró la comida, solo si la registró el mismo día de la comida. En cualquier otro caso la app MUST NOT mostrar una hora.

#### Scenario: Registrada en el día
- **GIVEN** un almuerzo de hoy registrado hoy a las 13:05, sin hora cargada
- **WHEN** lo ve en la galería
- **THEN** muestra 13:05

#### Scenario: Cargada otro día
- **GIVEN** una cena de ayer registrada hoy a las 9:00, sin hora cargada
- **WHEN** la ve en la galería
- **THEN** no muestra hora

### Requirement: Detalle con hora y nota
Tocar una comida SHALL abrir su detalle con la foto, la fecha, la hora, la nota, los totales y cada alimento con su cantidad y sus kcal, y la acción de abrir el diario de ese día. El socio SHALL poder cargar, cambiar y quitar la hora y una nota de hasta 500 caracteres. Una hora inválida o una nota más larga MUST NOT guardarse. Si el guardado falla, la app MUST avisar y conservar lo escrito.

#### Scenario: Cargar hora y nota
- **WHEN** en la cena de ayer carga 21:30 y "Cumple de Ana", y guarda
- **THEN** el detalle y la grilla muestran 21:30, y la nota se lee en el detalle

#### Scenario: Quitar la nota
- **WHEN** borra el texto de la nota y guarda
- **THEN** la comida queda sin nota

#### Scenario: Hora inválida
- **WHEN** escribe 25:10
- **THEN** ve el error y no puede guardar

#### Scenario: Comida borrada mientras tanto
- **WHEN** abre el detalle de una comida que ya no existe
- **THEN** ve que la comida ya no está y puede volver a la galería

### Requirement: Fotos privadas con enlace que vence
La galería SHALL servir las fotos solo con URLs firmadas de 10 minutos como máximo. Si la URL venció mientras la pantalla seguía abierta, la app MUST pedir una nueva sin acción del socio. Si la foto no se puede cargar, MUST mostrar el lugar de la foto vacío y el resto de los datos.

#### Scenario: URL vencida
- **GIVEN** la galería abierta hace más de 10 minutos
- **WHEN** el socio vuelve a la app y mira una foto
- **THEN** la foto se ve con una URL nueva

#### Scenario: El archivo no está
- **WHEN** el archivo de una foto no se puede cargar
- **THEN** la comida aparece con el ícono, sin dejar de mostrar sus alimentos y kcal

### Requirement: Borrar la foto de una comida
Desde el detalle, el socio SHALL poder borrar la foto después de confirmarlo. MUST borrarse el archivo y su registro, y la comida MUST quedar con sus ítems, hora y nota. La app MUST avisar antes que la foto no se puede recuperar.

#### Scenario: Borrar la foto
- **WHEN** confirma borrar la foto del almuerzo
- **THEN** el almuerzo sigue en la galería con sus alimentos y kcal, sin foto

#### Scenario: Cancelar
- **WHEN** toca borrar la foto y después cancela
- **THEN** la foto sigue en la comida

### Requirement: Acceso a la galería
La galería SHALL abrirse desde Nutrición solo con el consentimiento `registro_nutricional` vigente, también en cadenas con la IA apagada. Sin conexión, MUST avisarlo, ofrecer reintentar y no permitir guardar ni borrar.

#### Scenario: Cadena con la IA apagada
- **GIVEN** un socio con fotos guardadas en una cadena que apagó la IA
- **WHEN** abre "Mis comidas"
- **THEN** ve sus comidas con las fotos

#### Scenario: Sin consentimiento
- **WHEN** un socio sin `registro_nutricional` vigente llega a la galería por un enlace directo
- **THEN** no ve ninguna comida y vuelve a Nutrición para activarlo

#### Scenario: Sin conexión
- **WHEN** abre la galería sin conexión
- **THEN** ve el aviso y la acción de reintentar
