## ADDED Requirements

### Requirement: Copiar una comida
El socio SHALL poder copiar los ítems de un momento a otra fecha, hasta hoy, y a cualquier momento. Lo copiado MUST sumarse a lo que ya había en el destino, con origen `copia`. Los valores de los ítems con alimento o receta MUST calcularse con el alimento o la receta actuales, y los de carga rápida MUST copiarse tal cual. Si un alimento o una receta ya no está disponible, ese ítem MUST NOT copiarse, el resto MUST copiarse y la app MUST avisar cuáles quedaron afuera.

#### Scenario: Copiar la cena de ayer al almuerzo de hoy
- **GIVEN** una cena de ayer con 200 g de "Pollo grillado" y "Ensalada mixta" de carga rápida con 120 kcal
- **WHEN** el socio la copia al almuerzo de hoy
- **THEN** el almuerzo de hoy suma los dos ítems con origen `copia`, y la ensalada con 120 kcal

#### Scenario: Snapshot nuevo
- **GIVEN** que después de la cena de ayer cambió el valor de "Pollo grillado" de 165 a 170 kcal por 100 g
- **WHEN** el socio copia esa cena a hoy
- **THEN** la cena de ayer sigue con 330 kcal y la copia de hoy tiene 340

#### Scenario: Alimento dado de baja
- **WHEN** el socio copia un momento que incluye un alimento propio dado de baja
- **THEN** se copian los demás ítems y la app avisa cuál no se copió

### Requirement: Copiar un día
El socio SHALL poder copiar todo un día a otra fecha, hasta hoy (hoy por defecto). Cada ítem MUST ir al mismo momento en la fecha de destino, con las mismas reglas que copiar una comida.

#### Scenario: Copiar ayer a hoy
- **GIVEN** que ayer registró desayuno y cena
- **WHEN** copia el día de ayer a hoy
- **THEN** hoy suma esos ítems en el desayuno y en la cena

#### Scenario: Día sin comidas
- **WHEN** el día que mira no tiene ítems
- **THEN** la acción de copiar el día no está disponible

### Requirement: Comidas sin ítems
Una comida que se queda sin ítems SHALL quedar borrada. Agregar después un ítem en ese momento MUST crear una comida nueva.

#### Scenario: Borrar el último ítem
- **WHEN** el socio borra el único ítem de la merienda y no lo deshace
- **THEN** la merienda queda vacía y no queda una comida sin ítems guardada

### Requirement: Sin conexión al copiar
Sin conexión, la app SHALL avisarlo y deshabilitar copiar una comida o un día.

#### Scenario: Copiar sin conexión
- **WHEN** el socio intenta copiar el día sin conexión
- **THEN** ve el aviso y no se copia nada
