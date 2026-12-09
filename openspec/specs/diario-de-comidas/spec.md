# diario-de-comidas Specification

## Purpose

Diario de comidas del socio en la app: lo que comió en el día contra la meta de ese día, en cinco momentos fijos, cargado por búsqueda en el catálogo, recientes o carga rápida, con edición, borrado con deshacer, agua y días anteriores. Solo con conexión en esta versión (C-23).

## Requirements

### Requirement: Diario del día
La pestaña Nutrición SHALL mostrar, para el día elegido, las kcal consumidas y las restantes contra la meta de ese día, y barras de proteínas, carbohidratos y grasas. La meta SHALL ser la del tipo de día (entreno si ese día tiene un entrenamiento registrado, descanso si no) cuando hay metas distintas.

#### Scenario: Día con comidas
- **GIVEN** un socio con meta de 2000 kcal que registró 1450 kcal hoy
- **WHEN** abre Nutrición
- **THEN** ve 1450 consumidas y 550 restantes

#### Scenario: Se pasó de la meta
- **GIVEN** un socio con meta de 2000 kcal que registró 2300 kcal
- **WHEN** abre Nutrición
- **THEN** ve que se pasó por 300 kcal

#### Scenario: Día de entreno
- **GIVEN** un socio con metas distintas para entreno y descanso que entrenó hoy
- **WHEN** abre Nutrición
- **THEN** los restantes se calculan contra la meta de entreno

### Requirement: Momentos del día
El diario SHALL mostrar cinco momentos fijos (desayuno, almuerzo, merienda, cena y colaciones), cada uno con sus ítems, el subtotal de kcal y la acción de agregar.

#### Scenario: Momento sin comidas
- **WHEN** el socio no registró nada en la merienda
- **THEN** la merienda aparece vacía con la acción de agregar

### Requirement: Agregar por búsqueda
El socio SHALL poder buscar en el catálogo sin acentos ni mayúsculas, por nombre o sinónimo, elegir porción casera o gramos y ver las kcal y macros antes de guardar. Al guardar, el ítem SHALL quedar en el momento y día elegidos con los valores que calcula la base.

#### Scenario: Búsqueda por sinónimo
- **WHEN** el socio busca "aguacate"
- **THEN** aparece "Palta"

#### Scenario: Vista previa por porción
- **WHEN** elige 2 tazas de "Arroz blanco cocido" (taza de 158 g, 130 kcal por 100 g)
- **THEN** ve 410,8 kcal antes de guardar

#### Scenario: Sin texto suficiente
- **WHEN** escribe una sola letra
- **THEN** ve sus alimentos recientes en lugar de resultados

### Requirement: Alimentos recientes
Al agregar, el socio SHALL ver primero los alimentos que usó últimamente, con la última cantidad, para agregarlos de nuevo con un toque.

#### Scenario: Agregar un reciente
- **GIVEN** un socio que ayer registró 2 unidades de "Huevo duro"
- **WHEN** abre Agregar en el desayuno y toca "Huevo duro" en recientes
- **THEN** se agregan 2 unidades al desayuno del día elegido

### Requirement: Carga rápida
El socio SHALL poder registrar un ítem con solo un nombre y las kcal, con proteínas, carbohidratos y grasas opcionales.

#### Scenario: Carga rápida sin macros
- **WHEN** guarda "Alfajor del kiosco" con 250 kcal
- **THEN** el ítem suma 250 kcal y 0 g de macros

### Requirement: Editar y borrar
El socio SHALL poder cambiar la cantidad, la porción o los gramos de un ítem y borrarlo. Borrar SHALL ofrecer deshacer durante 5 segundos.

#### Scenario: Cambiar la cantidad
- **WHEN** cambia "Pan francés" de 1 a 2 unidades
- **THEN** el ítem y los totales del día se actualizan

#### Scenario: Deshacer un borrado
- **WHEN** borra un ítem y toca "Deshacer" antes de 5 segundos
- **THEN** el ítem vuelve con sus valores

### Requirement: Agua
El diario SHALL permitir sumar vasos de 250 ml y quitar el último, y mostrar el total del día contra la meta de agua cuando exista.

#### Scenario: Sumar y quitar un vaso
- **WHEN** el socio suma 3 vasos y quita 1
- **THEN** el día queda con 500 ml

### Requirement: Otros días
El socio SHALL poder ver y editar días anteriores con las mismas acciones que hoy, y MUST NOT poder ir a días posteriores a hoy.

#### Scenario: Cargar algo de ayer
- **WHEN** va al día anterior y agrega una cena
- **THEN** la cena queda con la fecha de ayer

#### Scenario: Día siguiente a hoy
- **WHEN** está en hoy
- **THEN** la acción de ir al día siguiente no está disponible

### Requirement: Sin conexión
Sin conexión, la pestaña SHALL avisarlo y deshabilitar agregar y guardar, conservando lo que el socio tipeó.

#### Scenario: Se corta la conexión al guardar
- **WHEN** el socio toca "Agregar" sin conexión
- **THEN** ve el aviso y el formulario conserva lo que había cargado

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
