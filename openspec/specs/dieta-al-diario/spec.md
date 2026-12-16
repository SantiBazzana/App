# dieta-al-diario Specification

## Purpose

Carga de las comidas de la dieta publicada en el diario del socio, con un toque y con posibilidad de deshacer.

## Requirements

### Requirement: Cargar una comida de la dieta con un toque
Con una dieta publicada, cada comida del día de hoy en Mi dieta y en la tarjeta «Tu dieta de hoy» SHALL ofrecer «Cargar al diario». Cargar MUST agregar al diario de hoy, en el momento de esa comida, un ítem por cada ítem de la dieta con alimento del catálogo, con los gramos de la dieta, los valores congelados de la dieta y origen `dieta`. Lo cargado MUST sumarse a lo que ya había en ese momento. Para otro día de la semana, el botón SHALL decir «Cargar hoy» y cargar esa comida en la fecha de hoy.

#### Scenario: Almuerzo de hoy
- **GIVEN** una dieta con almuerzo de lunes de pollo 180 g y arroz 200 g, y hoy es lunes
- **WHEN** el socio toca «Cargar al diario» en el almuerzo
- **THEN** el almuerzo de hoy suma esos dos ítems con origen `dieta` y los valores de la dieta

#### Scenario: Comida de otro día
- **GIVEN** hoy es martes
- **WHEN** el socio mira el miércoles y toca «Cargar hoy» en la cena
- **THEN** la cena del miércoles se carga en la cena de hoy

### Requirement: Ítems que no se pueden cargar
Los ítems libres de la dieta MUST NO cargarse, el resto MUST cargarse y la app MUST decir cuáles quedaron afuera. Si ningún ítem se puede cargar, el botón MUST NO mostrarse para esa comida.

#### Scenario: Ensalada a gusto
- **GIVEN** un almuerzo con pollo, arroz y «Ensalada de hojas verdes, a gusto» sin valores
- **WHEN** el socio lo carga
- **THEN** se cargan el pollo y el arroz, y la app avisa que la ensalada no se cargó

### Requirement: Deshacer y carga repetida
Después de cargar, la app SHALL ofrecer «Deshacer» durante 10 segundos, que borra exactamente los ítems de esa carga. Si ese momento de hoy ya tiene ítems cargados desde la misma comida de la dieta, la app MUST pedir confirmación antes de cargarla otra vez. Sin conexión, la app MUST avisar que hace falta conexión y no cargar nada.

#### Scenario: Deshacer
- **WHEN** el socio carga el desayuno y toca «Deshacer»
- **THEN** el desayuno de hoy vuelve a lo que tenía antes

#### Scenario: Dos veces el mismo almuerzo
- **GIVEN** el almuerzo de la dieta ya cargado hoy
- **WHEN** el socio toca otra vez «Cargar al diario»
- **THEN** la app pregunta si quiere cargarlo de nuevo

### Requirement: Lo cargado es del socio
Los ítems con origen `dieta` SHALL poder editarse y borrarse como cualquier ítem del diario. Cargar MUST exigir lo mismo que agregar un alimento al diario (consentimiento de registro nutricional, autorización del tutor si es menor, membresía y cadena activas) y una dieta publicada del socio en esa cadena, aunque ya no tenga seguimiento. Los valores MUST tomarse de la dieta en la base, no del teléfono.

#### Scenario: Valores que manda el teléfono
- **WHEN** la app manda un pedido de carga con kcal distintas de las de la dieta
- **THEN** se guardan las de la dieta

#### Scenario: Dieta sin seguimiento
- **GIVEN** un socio que dejó de compartir y conserva la dieta
- **WHEN** carga una comida
- **THEN** se carga

### Requirement: Marca «De la dieta»
En la ficha del panel, el nutricionista vinculado SHALL ver la marca «De la dieta» en los ítems con origen `dieta`, y «De la dieta, con cambios» si el socio cambió los gramos después de cargarlos. El diario del socio SHALL mostrar la misma marca.

#### Scenario: Cambió los gramos
- **GIVEN** un arroz cargado desde la dieta con 200 g
- **WHEN** el socio lo cambia a 150 g
- **THEN** el nutricionista ve «De la dieta, con cambios»
